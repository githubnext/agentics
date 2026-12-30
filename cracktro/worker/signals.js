import { expression } from "./expression.js";
import { smoothNoise } from "../operators/Ambient.js";

// Scalar ports only. All evaluators are pure per sample; no extension owns a clock.
const scalar = (sample, domain, live = false) => Object.freeze({
  sample, domain, live, output: "number", lifecycle: "sample",
  inputs: domain ? ["observation", ...(sample.length === 2 ? ["key"] : [])] : Array(sample.length).fill("number"),
});
const clamp = x => Math.min(1, Math.max(0, x));
const normalize = (x, a, b) => {
  if (a >= b) throw new RangeError("Expected increasing normalization range");
  return clamp((x - a) / (b - a));
};
export const math = Object.freeze({
  add: scalar((a, b) => a + b), sub: scalar((a, b) => a - b),
  mul: scalar((a, b) => a * b), div: scalar((a, b) => a / b),
  min: scalar(Math.min), max: scalar(Math.max),
  normalize: scalar(normalize),
  map: scalar((x, a, b, lo, hi) => lo + normalize(x, a, b) * (hi - lo)),
  mix: scalar((a, b, weight) => a + (b - a) * clamp(weight)),
  select: scalar((condition, yes, no) => condition ? yes : no),
  smooth: scalar(x => clamp(x) ** 2 * (3 - 2 * clamp(x))),
  noise: scalar((time, seed) => smoothNoise(time, seed)),
});
export const sources = Object.freeze({
  narrative: scalar(f => f.t, "narrative"),
  ambient: scalar(f => f.ambientTime ?? 0, "ambient"),
  deck: scalar(f => f.domains.deck, "deck", true),
  step: scalar(f => f.domains.step, "step"),
  stepTime: scalar(f => f.domains.stepTime, "stepTime"),
  direction: scalar(f => f.domains.direction, "navigation"),
  audio: scalar(f => f.domains.audio, "audio", true),
  playing: scalar(f => f.domains.playing, "audio", true),
  input: scalar((f, key) => f.signals?.[key], "input", true),
  simulation: scalar((f, key) => f.signals?.[key], "simulation", true),
});

const valid = name => typeof name === "string" && /^[\w-]+$/.test(name);
const record = value => value && typeof value === "object" && !Array.isArray(value);

/** Compile named scalar dependencies in topological order, including local subgraph scopes. */
export function compileSignals(graph, tracks, fail) {
  const domains = new Set(), dependencies = Object.create(null);
  let count = 0;
  function scope(nodes, prefix, params, stack) {
    const visiting = new Set(), compiled = new Set(), program = [];
    const values = Object.create(null);
    if (!record(nodes)) throw new TypeError(`${prefix}: expected a signal map`);
    function read(arg) {
      if (Number.isFinite(arg)) return () => arg;
      if (!valid(arg)) throw new TypeError(`${prefix}: expected signal name or finite number`);
      if (Object.hasOwn(params, arg)) return params[arg];
      if (!Object.hasOwn(nodes, arg)) throw new Error(`${prefix}: unknown signal ${arg}`);
      if (visiting.has(arg)) throw new Error(`${prefix}.${arg}: cycle through ${[...visiting].join(" -> ")}`);
      if (!compiled.has(arg)) {
        if (++count > 4096) throw new RangeError("Too many expanded signals");
        visiting.add(arg);
        const path = `${prefix}.${arg}`, node = nodes[arg];
        const error = message => { throw new TypeError(`${path}: ${message}`); };
        const fields = (...allowed) => {
          for (const key of Object.keys(node)) if (!allowed.includes(key)) error(`unexpected field ${key}`);
        };
        let evaluate;
        dependencies[path] = [];
        if (typeof node === "string") {
          domains.add("narrative");
          if (node.startsWith("track:")) {
            const key = node.slice(6);
            if (!Object.hasOwn(tracks?.tracks ?? {}, key)) error(`unknown track ${key}`);
            evaluate = frame => frame.tracks[key];
          } else {
            try { evaluate = expression(node.replace(/^expr:/, "")); }
            catch (cause) { error(cause.message); }
          }
        } else if (!record(node)) error("expected a signal node");
        else if ("source" in node) {
          const def = Object.hasOwn(sources, node.source) && sources[node.source];
          if (!def) error(`unknown source ${node.source}`);
          domains.add(def.domain);
          if (def.inputs.includes("key")) {
            fields("source", "key");
            if (typeof node.key !== "string" || !/^--[\w-]+$/.test(node.key)) error("expected --input key");
          } else fields("source");
          evaluate = frame => def.sample(frame, node.key);
        } else {
          fields("op", "args");
          const args = node.args;
          if (!Array.isArray(args)) error("expected args array");
          dependencies[path] = args.filter(a => typeof a === "string");
          const ports = args.map(read);
          if (Object.hasOwn(math, node.op)) {
            const { sample: fn, inputs: contract } = math[node.op];
            if (contract.length !== ports.length) error(`${node.op} expects ${contract.length} numeric ports`);
            const inputs = new Array(ports.length);
            evaluate = () => {
              for (let i = 0; i < ports.length; i++) inputs[i] = ports[i]();
              return fn(...inputs);
            };
          } else {
            const sub = Object.hasOwn(graph.subgraphs ?? {}, node.op) && graph.subgraphs[node.op];
            if (!sub) error(`unknown operator ${node.op}`);
            if (stack.includes(node.op)) error(`recursive subgraph ${node.op}`);
            if (!Array.isArray(sub.params) || sub.params.length !== ports.length ||
                new Set(sub.params).size !== ports.length || !valid(sub.output) ||
                !sub.params.every(p => valid(p) && !Object.hasOwn(sub.signals ?? {}, p)) ||
                !Object.hasOwn(sub.signals ?? {}, sub.output)) error(`invalid ports for ${node.op}`);
            const local = scope(sub.signals, path, Object.fromEntries(sub.params.map((p, i) => [p, ports[i]])), [...stack, node.op]);
            evaluate = frame => local(frame)[sub.output];
          }
        }
        visiting.delete(arg);
        compiled.add(arg);
        program.push([arg, path, evaluate]);
      }
      return () => values[arg];
    }
    for (const name of Object.keys(nodes)) read(name);
    return frame => {
      for (const [name, path, evaluate] of program) {
        try {
          const value = evaluate(frame);
          if (!Number.isFinite(value) || !Number.isFinite(Math.fround(value))) throw new Error("Non-finite or missing sample");
          values[name] = value;
        } catch (cause) { throw new Error(`${path}: ${cause.message}`, { cause }); }
      }
      return values;
    };
  }
  try {
    const sample = scope(graph?.signals ?? {}, "signals", {}, []);
    return { sample, domains: [...domains], dependencies };
  } catch (error) { fail("signals", error.message); }
}
