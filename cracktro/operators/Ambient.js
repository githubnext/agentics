import { expression } from "../worker/expression.js";

const turn = 2 * Math.PI;
const levels = { off: 0, subtle: .65, normal: 1, expressive: 1.5 };
const clamp = n => Math.min(1, Math.max(0, n));
const smooth = x => x * x * (3 - 2 * x);
export function hash(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}
export function random(seed, i) {
  let h = Math.imul(seed ^ i, 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function smoothNoise(x, seed) {
  const i = Math.floor(x), f = smooth(x - i);
  return 2 * ((1 - f) * random(seed, i) + f * random(seed, i + 1)) - 1;
}
/** Cache once per stable instance, not once per frame or draw index. */
export function ambientInstance(pose, id) {
  const seed = hash(`${pose.seed}:${id}`);
  return { phase: turn * random(seed, 0), gain: 1 + pose.variation * (random(seed, 1) - .5) };
}

// One jittered onset per cell. Adjacent starts are always in [min, max];
// duration <= min means only this cell and its predecessor can contribute.
function impulse(t, p) {
  const span = (p.min + p.max) / 2, cell = Math.floor(t / span);
  for (let offset = 0; offset <= 1; offset++) {
    const i = cell - offset;
    const u = (t - i * span - random(p.seed, i) * (span - p.min)) / p.duration;
    if (u >= 0 && u < 1) return smooth(u < p.attack ? u / p.attack : (1 - u) / (1 - p.attack));
  }
  return 0;
}

const neutral = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, scale: 1, opacity: 1, intensity: 1 };
const parameters = {
  amplitude: "number >= 0, object units, radians or fraction", period: "seconds > 0", frequency: "Hz > 0 instead of period",
  phase: "radians (default seeded)", variation: "0..1 (0.2)", seed: "integer (0)", sync: "group ID",
  weight: "0..1 (1)", intensity: "off|subtle|normal|expressive (subtle)", bind: "weight/intensity: --channel",
};
function recipe(name, description, channel, amplitude, period, signal = "sin", extra = {}) {
  /** @type {Record<string, string>} */
  const options = { ...parameters, ...extra };
  if (signal === "sin" || signal === "cos") options.bias = "finite offset in amplitude units (0)";
  if (signal === "impulse") {
    delete options.period;
    delete options.frequency;
    delete options.phase;
  }
  const outputs = channel === "light" ? ["intensity", "opacity"] : channel === "xy" ? ["x", "y"] : [channel];
  return { name, description, channel, outputs, amplitude, period, signal, backends: "DOM SVG Canvas Cracktro3D GLSL",
    parameters: options, neutral, reduced: "neutral", example: { ambient: name } };
}
const axis = { axis: "x|y|z (z for rotation, y for hover, x for vibrate)" };
export const recipes = [
  recipe("breathe", "Expand and contract", "scale", .016, 4),
  recipe("hover", "Lift along an axis", "y", .035, 5, "sin", axis),
  recipe("sway", "Turn about a pivot", "rz", .028, 7, "sin", axis),
  recipe("rock", "Alternate tilt", "rz", .022, 4, "cos", axis),
  recipe("drift", "Wander independently", "xy", .035, 9, "noise"),
  recipe("orbit", "Circle the origin", "xy", .04, 7, "circle"),
  recipe("pulse", "Modulate light", "light", .075, 5),
  recipe("shimmer", "Vary light smoothly", "light", .06, 1.6, "noise"),
  recipe("vibrate", "Small rapid displacement", "x", .007, .14, "sin", axis),
  recipe("glance", "Occasional turn", "rz", .13, null, "impulse",
    { ...axis, min: "seconds (6)", max: "seconds (20)", duration: "seconds <= min (1.2)", attack: "fraction in (0,1) (0.3)" }),
];
const catalog = new Map(recipes.map(r => [r.name, r]));
const sine = expression("sin(t)"), cosine = expression("cos(t)");
function compileRecipe(raw, id, defaults) {
  const p = typeof raw === "string" ? { type: raw } : raw;
  const r = catalog.get(p?.type);
  const fail = why => { throw new Error(`Ambient ${id}: ${why}`); };
  if (!r) fail(`unknown recipe ${p?.type}`);
  for (const key of Object.keys(p)) if (key !== "type" && !Object.hasOwn(r.parameters, key)) fail(`unknown ${key}`);
  const { amplitude = r.amplitude, bias = 0, phase, variation = defaults.variation ?? .2, intensity = defaults.intensity ?? "subtle",
    seed = defaults.seed ?? 0, weight = 1, bind = {}, sync, min = 6, max = 20, duration = 1.2, attack = .3 } = p;
  const period = p.frequency === undefined ? p.period ?? r.period : 1 / p.frequency;
  if (!Number.isSafeInteger(seed) || typeof intensity !== "string" || !Object.hasOwn(levels, intensity) || ![amplitude, bias, variation, weight].every(Number.isFinite) ||
      amplitude < 0 || variation < 0 || variation > 1 || weight < 0 || weight > 1 ||
      (phase !== undefined && !Number.isFinite(phase)) || (sync !== undefined && (typeof sync !== "string" || !sync)) ||
      (p.axis !== undefined && !["x", "y", "z"].includes(p.axis))) fail("invalid motion parameters");
  if (r.signal === "impulse") {
    if (![min,max,duration,attack].every(Number.isFinite) ||
        duration <= 0 || min < duration || max < min || attack <= 0 || attack >= 1) fail("invalid impulse timing");
  } else if (!Number.isFinite(period) || period <= 0 || (p.frequency !== undefined && (p.period !== undefined || !Number.isFinite(p.frequency))))
    fail("expected positive period or frequency");
  if (!bind || typeof bind !== "object" || Array.isArray(bind) || Object.entries(bind).some(([k,v]) =>
    !["intensity", "weight"].includes(k) || typeof v !== "string" || !/^--[\w-]+$/.test(v))) fail("invalid binding");
  const channel = !p.axis ? r.channel : r.channel.startsWith("r") ? `r${p.axis}` : p.axis;
  const key = hash(JSON.stringify([seed, sync ? "group" : "object", sync ?? id, r.name, channel]));
  const vary = i => 1 + variation * (random(key, i) - .5);
  return { channel, signal: r.signal, angle: { t: 0 }, amplitude: amplitude * vary(1), bias, gain: levels[intensity] * weight,
    frequency: period ? vary(2) / period : 0, phase: phase ?? turn * random(key, 3), variation, seed: key,
    direction: variation && random(key, 4) < .5 ? -1 : 1, bind, min, max, duration, attack };
}

function compile({ targets, ...defaults }) {
  if (!targets || typeof targets !== "object" || Array.isArray(targets) || !Object.keys(targets).length)
    throw new Error("Expected ambient targets");
  if (!Number.isSafeInteger(defaults.seed ?? 0) || !Object.hasOwn(levels, defaults.intensity ?? "subtle") ||
      !Number.isFinite(defaults.variation ?? 0) || defaults.variation < 0 || defaults.variation > 1)
    throw new Error("Invalid ambient defaults");
  return Object.entries(targets).map(([id, spec]) => {
    if (!id || !spec || (Array.isArray(spec) && !spec.length)) throw new Error("Expected a named ambient target and recipe");
    return { id, parts: [spec].flat().map(p => compileRecipe(p, id, defaults)), pose: { ...neutral }, slots: [] };
  });
}

function sample(pose, parts, time, read) {
  Object.assign(pose, neutral);
  const first = parts[0];
  pose.seed = first.seed >>> 8; // exactly representable in a float slot
  pose.phase = first.phase;
  pose.variation = first.variation;
  pose.strength = 0;
  if (time === null) return;
  for (const p of parts) {
    if (!p.gain) continue;
    const gain = p.gain * read(p.bind.intensity) * read(p.bind.weight);
    pose.strength = Math.max(pose.strength, gain);
    if (!gain) continue;
    const a = p.amplitude * gain, x = time * p.frequency + p.phase / turn;
    const angle = p.angle;
    angle.t = turn * x;
    const value = gain * p.bias + a * (p.signal === "noise" ? smoothNoise(x, p.seed) :
      p.signal === "impulse" ? p.direction * impulse(time, p) : p.signal === "cos" ? cosine(angle) : sine(angle));
    if (p.channel === "xy") {
      pose.x += value;
      pose.y += a * (p.signal === "circle" ? p.direction * cosine(angle) : smoothNoise(x, ~p.seed));
    } else if (p.channel === "light") {
      pose.intensity *= Math.max(0, 1 + value);
      pose.opacity *= clamp(1 + (value - a) / 2);
    } else if (p.channel === "scale") pose.scale *= Math.max(.001, 1 + value);
    else pose[p.channel] += value;
  }
}

/** A virtual host layer: one batched slot bank, no generated DOM or per-object messages. */
export const Ambient = {
  name: "Ambient", version: 1, inputs: {}, defaults: { targets: {}, seed: 0, intensity: "subtle", variation: .2 },
  description: "Compose deterministic secondary poses after narrative channels.",
  example: { op: "Ambient", params: { targets: { agent: "breathe" } } },
  hostContext: () => true,
  validate(spec, tracks, fail) {
    try { compile(spec.params ?? {}); } catch (error) { fail("params", error.message); }
  },
  remount: (prev, next) => prev.targets !== next.targets || prev.seed !== next.seed ||
    prev.variation !== next.variation || prev.intensity !== next.intensity,
  mount(ctx, params) {
    const time = ctx.slot(0, "--ambient-time", "");
    const targets = compile(params);
    for (const target of targets) {
      target.slots = [...Object.keys(neutral), "strength", "seed", "phase", "variation"].map(key =>
        [key, ctx.slot(0, `--ambient-${key}`, target.id)]);
    }
    return { time, targets };
  },
  update(state, t, params, frame) {
    const read = name => {
      if (!name) return 1;
      const value = frame.host[name] ?? frame.signals?.[name];
      if (!Number.isFinite(value)) throw new Error(`Missing or non-finite ambient input ${name}`);
      return clamp(value);
    };
    frame.values[state.time] = frame.ambientTime ?? -1;
    for (const { pose, parts, slots } of state.targets) {
      sample(pose, parts, frame.ambientTime, read);
      for (const [key, slot] of slots) frame.values[slot] = pose[key];
    }
  },
};
