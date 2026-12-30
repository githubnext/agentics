import { operators } from "../operators/index.js";
import { expression } from "./expression.js";
import { compileTracks } from "./tracks.js";
import { compileSignals } from "./signals.js";
import { migrate } from "../migrations/index.js";

const record = value => !!value && typeof value === "object" && !Array.isArray(value);
const positive = n => Number.isFinite(n) && n > 0;
const types = {
  number: Number.isFinite, string: x => typeof x === "string",
  color: x => typeof x === "string" && /^#[0-9a-f]{6}$/i.test(x), bool: x => typeof x === "boolean",
};

export function compile(graph, tracks, registry = operators) {
  const errors = [], nodes = new Map();
  const fail = (path, message) => errors.push({ path, message });
  const upgraded = migrate(graph, tracks, registry, fail);
  ({ graph, tracks } = upgraded);
  if (!record(tracks?.tracks)) fail("tracks", "Expected track map");
  if (!positive(tracks?.bpm)) fail("bpm", "Expected positive BPM");
  if (!positive(tracks?.rowsPerBeat)) fail("rowsPerBeat", "Expected positive rowsPerBeat");
  if (!record(graph?.operators)) fail("operators", "Expected operator map");
  if (graph?.stepMs !== undefined && !positive(graph.stepMs)) fail("stepMs", "Expected positive step duration");
  if (graph?.stillMs !== undefined && (!Number.isFinite(graph.stillMs) || graph.stillMs < 0))
    fail("stillMs", "Expected nonnegative still time");
  if (!Array.isArray(graph?.slides) || !graph.slides.length) fail("slides", "Expected nonempty slide list");
  const docs = record(graph?.operators) ? graph.operators : {};
  const signals = compileSignals(graph, tracks, fail);
  let ambientRoot;
  function binding(source, path) {
    if (typeof source !== "string") return fail(path, "Expected a binding string");
    if (source.startsWith("signal:")) {
      const key = source.slice(7);
      if (!Object.hasOwn(graph.signals ?? {}, key)) return fail(path, `Unknown signal ${key}`);
      return frame => frame.named[key];
    }
    if (source.startsWith("track:")) {
      const key = source.slice(6);
      if (!Object.hasOwn(tracks?.tracks ?? {}, key)) return fail(path, `Unknown track ${key}`);
      return frame => frame.tracks[key];
    }
    try { return expression(source.replace(/^expr:/, "")); }
    catch (error) { fail(path, error.message); }
  }
  for (const [id, spec] of Object.entries(docs)) {
    const path = `operators.${id}`;
    if (!id || typeof spec?.op !== "string" || !Object.hasOwn(registry, spec.op)) {
      fail(path, `Unknown operator ${spec?.op}`);
      continue;
    }
    const def = registry[spec.op], children = [], bindings = [], context = [], animated = [];
    if (def === operators.Ambient) {
      if (ambientRoot || !Array.isArray(graph.slides) || graph.slides.at(-1)?.root !== id ||
          graph.slides.slice(0, -1).some(s => s?.root === id) || spec.context !== undefined)
        fail(path, "Use one Ambient batch as the final root");
      ambientRoot = id;
    }
    def.validate?.(spec, tracks, (field, message) => fail(`${path}.${field}`, message));
    for (const key of ["params", "inputs", "bind", "context"])
      if (spec[key] !== undefined && !record(spec[key])) fail(`${path}.${key}`, "Expected object");
    const params = { ...def.defaults, ...spec.params };
    for (const key of Object.keys(spec.params ?? {}))
      if (!Object.hasOwn(def.defaults, key) && !Object.hasOwn(types, def.inputs[key])) fail(`${path}.params.${key}`, "Unknown param");
    for (const key of Object.keys(spec.inputs ?? {}))
      if (!["layer", "layer[]"].includes(def.inputs[key])) fail(`${path}.inputs.${key}`, "Unknown layer port");
    for (const [key, type] of Object.entries(def.inputs)) {
      if (Object.hasOwn(types, type)) {
        if (!Object.hasOwn(spec.bind ?? {}, key) || Object.hasOwn(spec.params ?? {}, key)) {
          if (!Object.hasOwn(params, key)) fail(`${path}.params.${key}`, "Missing input");
          else if (!types[type](params[key])) fail(`${path}.params.${key}`, `Expected ${type}`);
        }
        continue;
      }
      const value = spec.inputs?.[key], at = `${path}.inputs.${key}`;
      if (value === undefined) fail(at, "Missing input");
      else if (type === "layer" ? typeof value !== "string" : !Array.isArray(value)) fail(at, `Expected ${type}`);
      else for (const child of [value].flat()) {
        if (typeof child !== "string" || !Object.hasOwn(docs, child)) fail(at, `Unknown input ${child}`);
        else if (docs[child]?.op === "Ambient") fail(at, "Ambient must be a root, not a child");
        else if (children.includes(child)) fail(at, `Duplicate layer ${child}`);
        else children.push(child);
      }
    }
    for (const [key, source] of Object.entries(spec.bind ?? {})) {
      const at = `${path}.bind.${key}`;
      if (def.inputs[key] !== "number") fail(at, "Expected numeric port");
      bindings.push([key, binding(source, at)]);
    }
    for (const [key, value] of Object.entries(spec.context ?? {})) {
      const at = `${path}.context.${key}`;
      if (!/^--[\w-]+$/.test(key)) fail(at, "Expected CSS variable");
      else if (typeof value === "string" && /^(track|expr|signal):/.test(value)) animated.push([key, binding(value, at)]);
      else if (Number.isFinite(value) || typeof value === "string") context.push([key, String(value)]);
      else fail(at, "Expected string or number");
    }
    nodes.set(id, { id, def, params, children, bindings, context, animated });
  }
  const seen = new Set(), visiting = new Set();
  function visit(id) {
    if (visiting.has(id)) return fail(`operators.${id}`, "Cycle");
    if (seen.has(id)) return;
    seen.add(id);
    visiting.add(id);
    for (const child of nodes.get(id)?.children ?? []) visit(child);
    visiting.delete(id);
  }
  for (const id of nodes.keys()) visit(id);
  const slides = new Set();
  for (const [i, slide] of (Array.isArray(graph?.slides) ? graph.slides : []).entries()) {
    if (!slide || typeof slide.id !== "string" || !slide.id || slides.has(slide.id)) fail(`slides.${i}`, "Invalid or duplicate slide");
    else slides.add(slide.id);
    if (!nodes.has(slide?.root)) fail(`slides.${i}.root`, "Unknown slide root");
    if (!Number.isFinite(slide?.start) || !positive(slide?.duration)) fail(`slides.${i}`, "Invalid timing");
  }
  if (!Array.isArray(graph?.transitions ?? [])) fail("transitions", "Expected array");
  else for (const [i, tr] of (graph?.transitions ?? []).entries()) {
    if (!slides.has(tr?.from) || !slides.has(tr?.to) || tr.from === tr.to ||
        !Number.isFinite(tr.at) || !positive(tr.duration) || !["Crossfade", "Wipe", "Slide", "Flash"].includes(tr.op))
      fail(`transitions.${i}`, "Invalid transition");
  }
  return { nodes, errors, graph, signals, applied: upgraded.applied, sample: compileTracks(tracks, fail) };
}
