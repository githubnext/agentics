import { createApplier } from "./applier.js";
import { trackPosition } from "./worker/tracks.js";

/** Explicit application uniforms; u_time remains narrative time. */
export function ambientUniforms(frame, id) {
  const p = frame.ambient?.[id];
  if (!p) throw new Error(`Unknown ambient target ${id}`);
  return { u_ambientTime: frame.ambientTime, u_strength: p.strength, u_seed: p.seed, u_phase: p.phase,
    u_variation: p.variation, u_intensity: p.intensity, u_offset: [p.x,p.y,p.z], u_rotation: [p.rx,p.ry,p.rz],
    u_scale: p.scale, u_opacity: p.opacity };
}

/** Save and restore around each call. Translation units are a fraction of size. */
export function applyAmbient2D(ctx, pose, size = 1, x = 0, y = 0) {
  ctx.translate(x + pose.x * size, y + pose.y * size);
  ctx.rotate(pose.rz);
  ctx.scale(pose.scale, pose.scale);
  ctx.translate(-x, -y);
  ctx.globalAlpha *= pose.opacity;
}

/** Translate existing delay/duration cues in milliseconds to normalized progress tracks. */
export function cueTracks(cues) {
  const tracks = Object.create(null), bindings = Object.create(null);
  let endMs = 0;
  for (const [name, cue] of Object.entries(cues)) {
    const { delay = 0, duration, bezier } = cue ?? {};
    if (!/^[\w-]+$/.test(name) || !Number.isFinite(delay) || delay < 0 ||
        !Number.isFinite(duration) || duration < 0 || !Number.isFinite(delay + duration))
      throw new Error(`Invalid graph cue "${name}": expected a name and nonnegative delay and duration`);
    const end = delay + duration;
    endMs = Math.max(endMs, end);
    bindings[`--${name}`] = `track:${name}`;
    if (bezier !== undefined) {
      if (!Array.isArray(bezier) || bezier.length !== 4 || !bezier.every(Number.isFinite) ||
          bezier[0] < 0 || bezier[0] > 1 || bezier[2] < 0 || bezier[2] > 1)
        throw new Error(`Invalid cubic bezier for ${name}`);
    }
    if (bezier && duration > 0) {
      // Sample both axes once: the curve's x coordinate is elapsed time, not its parameter.
      tracks[name] = Array.from({ length: 65 }, (_, i) => {
        const t = i / 64, u = 1 - t;
        const axis = (a, b) => 3 * u * t * (u * a + t * b) + t ** 3;
        return { row: delay + duration * axis(bezier[0], bezier[2]), value: axis(bezier[1], bezier[3]), interp: "linear" };
      });
    } else tracks[name] = duration > 0
      ? [{ row: delay, value: 0, interp: "linear" }, { row: end, value: 1 }]
      : [...(delay > 0 ? [{ row: 0, value: 0, interp: "step" }] : []), { row: delay, value: 1 }];
  }
  return { bindings, tracks: { version: 1, bpm: 60, rowsPerBeat: 1000, tracks }, endMs };
}

/** Lower authoring shorthand to the worker's data-only, versioned graph. */
export function graphDocuments(spec, id = "host", ambient = spec.ambient) {
  if (typeof spec === "number") spec = { signals: { progress: spec } };
  const { version = 2, cycleMs, stepMs, root, slides, transitions = [], content, subgraphs } = spec;
  if (version !== 2) throw new Error(`Unsupported graph version ${version}; migrate to version 2`);
  const operators = { ...spec.operators }, signals = Object.create(null), cues = Object.create(null);
  const context = { ...spec.context }, recordings = new Map();
  let running = !!spec.operators || !!spec.context || !!subgraphs || cycleMs !== undefined;
  for (const [name, signal] of Object.entries(spec.signals ?? {})) {
    if (!/^[\w-]+$/.test(name) || name.startsWith("--") || Object.hasOwn(context, `--${name}`)) throw new Error(`Invalid or conflicting signal ${name}`);
    context[`--${name}`] = `signal:${name}`;
    if (typeof signal === "number" || signal && typeof signal === "object" && "duration" in signal) {
      const cue = typeof signal === "number" ? { duration: signal } : signal;
      if (Object.keys(cue).some(key => !["duration", "delay", "bezier"].includes(key))) throw new Error(`Invalid cue ${name}`);
      cues[name] = cue;
      signals[name] = `track:${name}`;
    } else if (signal && typeof signal === "object" && "from" in signal) {
      signals[name] = { source: "simulation", key: `--${name}` };
    } else if (signal && typeof signal === "object" && "recording" in signal) {
      if (Object.keys(signal).length !== 1 || !Array.isArray(signal.recording) || !signal.recording.length ||
          signal.recording.some((point, i, all) => !point || !Number.isFinite(point.ms) || point.ms < 0 ||
            !Number.isFinite(point.value) || Object.keys(point).length !== 2 || i && all[i - 1].ms >= point.ms))
        throw new Error(`Invalid recording ${name}`);
      recordings.set(name, signal.recording);
      signals[name] = `track:${name}`;
      running = true;
    } else {
      signals[name] = signal;
      if (typeof signal === "string" || signal?.source === "narrative") running = true;
    }
  }
  const finite = Object.keys(cues).length > 0;
  const converted = cueTracks(cues);
  const tracks = spec.tracks ? { ...spec.tracks, tracks: { ...spec.tracks.tracks } } :
    finite || recordings.size ? converted.tracks : { version: 1, bpm: 120, rowsPerBeat: 4, tracks: {} };
  const rows = tracks.bpm * tracks.rowsPerBeat / 60000;
  function addTrack(name, keys) {
    if (Object.hasOwn(tracks.tracks, name)) throw new Error(`Duplicate signal track ${name}`);
    Object.defineProperty(tracks.tracks, name, { enumerable: true, value: keys.map(k => ({ ...k, row: k.row * rows })) });
  }
  if (spec.tracks) for (const [name, keys] of Object.entries(converted.tracks.tracks)) addTrack(name, keys);
  for (const [name, keys] of recordings) addTrack(name, keys.map(({ ms, value }) => ({ row: ms, value })));
  const stillMs = spec.stillMs ?? converted.endMs;
  if (stepMs !== undefined && (!Number.isFinite(stepMs) || stepMs <= 0 || cycleMs !== undefined))
    throw new Error("Expected positive stepMs without cycleMs");
  if (!Number.isFinite(stillMs) || stillMs < 0 || (cycleMs !== undefined && (!Number.isFinite(cycleMs) || cycleMs < 1)))
    throw new Error("Expected nonnegative stillMs and positive cycleMs");
  if (cycleMs !== undefined && finite) throw new Error("Use cycleMs for continuous signals, not finite cues");
  if (root !== undefined && slides !== undefined) throw new Error("Choose a root or a local slide list, not both");
  const timeline = slides ? [...slides] : [];
  function append(name, node) {
    while (Object.hasOwn(operators, name) || timeline.some(s => s.id === name)) name += "_";
    operators[name] = node;
    timeline.push({ id: name, root: name, start: 0, duration: Number.MAX_VALUE });
  }
  if (!slides && (spec.operators || root)) {
    const ids = Object.keys(operators);
    if (!root && ids.length !== 1) throw new Error("Specify the root of a multi-operator slide graph");
    const key = root ?? ids[0];
    timeline.push({ id: key, root: key, start: 0, duration: Number.MAX_VALUE });
  }
  if (!timeline.length || Object.keys(context).length) append(id, { op: "Host", params: { host: true }, context });
  if (ambient) append("ambient", { op: "Ambient", params: ambient });
  const graph = { version, operators, signals, subgraphs, slides: timeline, transitions, content, stepMs, stillMs };
  return { graph, tracks, stillMs, endMs: finite || !running ? converted.endMs : undefined };
}

/** Drive a paused graph from the slide clock; never start an independent playback clock. */
export function scheduleGraph(root, spec, { onError, reducedMotion, animationLoops, frameAnimations = false, steps,
  ambient = spec.ambient, ambientElements, observations, starts = [], visit = 1, direction = 1, audio, deckTime, clock = { offset: 0, paused: undefined } }) {
  const { graph, tracks, stillMs, endMs: cueEnd } = graphDocuments(spec, "host", ambient);
  const position = trackPosition(tracks);
  const continuous = !!ambient || Object.values(graph.operators).some(node => node.op === "Ambient");
  let compiled, revision = 0, observationRevision = 0, workerUs, disposed = false;
  let controlRevision = 0;
  let previous, pending, failure, frame, accepted, controls, lastStep = starts.length;
  const stepMs = graph.stepMs;
  if (stepMs && !steps) throw new Error("Step timing requires a slide steps() hook");
  let endMs = stepMs ? stillMs : cueEnd;
  const limit = spec.cycleMs === undefined ? Infinity : animationLoops() * spec.cycleMs - 1;
  function fail(event) {
    if (failure || disposed) return;
    const detail = event.detail?.map?.(d => `${d.path}: ${d.message}`).join("; ");
    failure = new Error([event.message || "Graph worker failed", detail].filter(Boolean).join(": "), { cause: event });
    pending?.reject(failure);
    pending = undefined;
    player.destroy();
    onError(failure);
  }
  const player = createApplier(root, {
    ambientElements, onError: fail, onCompiled(info) { compiled = info; },
    onApplied(t, values, slots, applied, cost) {
      if (frame?.revision === applied) return;
      workerUs = cost;
      // The transport recycles its buffer immediately after this callback.
      const nodes = Object.create(null), motion = continuous && Object.create(null);
      nodes[0] = Object.create(null);
      for (const { slot, prop, id, ambient } of slots) {
        if (ambient === undefined) (nodes[id] ??= Object.create(null))[prop] = values[slot];
        else if (ambient) (motion[ambient] ??= Object.create(null))[prop.slice("--ambient-".length)] = values[slot];
      }
      for (const node of Object.values(nodes)) Object.freeze(node);
      if (motion) for (const pose of Object.values(motion)) Object.freeze(pose);
      frame = Object.freeze({ visit, revision: applied, observationRevision, t, ...position(t),
        values: nodes[0], nodes: Object.freeze(nodes), inputs: controls, domains: previous.domains,
        ambientTime: previous.ambientTime ?? 0, ...(motion && { ambient: Object.freeze(motion) }) });
      pending?.resolve(frame);
      pending = undefined;
    },
  });
  try {
    player.load(graph, tracks);
  } catch (error) {
    player.destroy();
    throw error;
  }
  function readSteps() {
    const [done, total] = steps();
    if (!Number.isSafeInteger(total) || total < 0 || total > 4096 ||
        !Number.isSafeInteger(done) || done < 0 || done > total)
      throw new RangeError("Invalid slide step count");
    return { done, total };
  }
  const uses = domain => compiled?.domains.includes(domain);
  const narrative = elapsed => Math.max(0, clock.paused ?? elapsed + clock.offset);
  function sample(elapsed, capture = false) {
    const snapshot = observations?.read();
    if (observations && !snapshot) {
      if (capture) throw new Error("No accepted simulation sample for still");
      return;
    }
    const reduced = capture || reducedMotion(), ms = narrative(elapsed);
    const { done, total } = steps ? readSteps() : { done: 0, total: 0 };
    if (lastStep !== done) {
      direction = Math.sign(done - lastStep);
      lastStep = done;
    }
    if (done < starts.length) starts.length = done;
    while (starts.length < done) starts.push(ms / 1000);
    if (stepMs) endMs = Math.max(stillMs, starts.length ? starts.at(-1) * 1000 + stepMs : 0);
    const end = stepMs ? endMs : cueEnd ?? limit;
    const final = stepMs ? capture ? Math.max(stillMs, stepMs) : endMs : stillMs;
    const t = (reduced ? final : Math.min(end, ms)) / 1000;
    const input = spec.inputs?.({ t, capture, reduced });
    if (spec.inputs && (!input || typeof input !== "object" || Array.isArray(input))) throw new Error("Expected graph input map");
    if (input && (Object.keys(input).length !== Object.keys(controls ?? {}).length ||
        Object.keys(input).some(key => !Object.hasOwn(controls ?? {}, key) || input[key] !== controls[key]))) {
      for (const [key, value] of Object.entries(input))
        if (!/^--[\w-]+$/.test(key) || !Number.isFinite(value) || Object.hasOwn(snapshot ?? {}, key))
          throw new Error(`Invalid or conflicting graph input ${key}`);
      controls = Object.freeze({ ...input });
    }
    if (snapshot !== accepted || previous?.controls !== controls) observationRevision++;
    accepted = snapshot;
    const ambientTime = reduced ? null : (continuous || uses("ambient")) ? Math.max(0, elapsed) / 1000 : undefined;
    const step = capture ? total : done;
    const stepTime = capture ? t : Math.max(0, (reduced ? t : ms / 1000) - (starts.at(-1) ?? 0));
    const { time = 0, playing = 0 } = reduced ? {} : audio?.() ?? {};
    const effects = reduced ? t : Math.min(ms, limit) / 1000;
    const domains = Object.freeze({ step, stepTime, direction, effects, deck: reduced ? t : deckTime?.() ?? elapsed / 1000, audio: time, playing });
    if (!capture && revision >= controlRevision && previous && !previous.capture && previous.t === t && previous.ambientTime === ambientTime &&
        previous.observationRevision === observationRevision && previous.domains.step === step &&
        (!frameAnimations || previous.domains.effects === effects) &&
        (!uses("stepTime") || previous.domains.stepTime === stepTime) &&
        (!uses("deck") || previous.domains.deck === domains.deck) &&
        (!uses("audio") || previous.domains.audio === time && previous.domains.playing === playing)) return;
    const changed = !previous || capture || previous.capture || previous.domains.step !== step;
    previous = { t, domains, ambientTime, observationRevision, controls, capture };
    player.seek({ t, domains, ambientTime, capture, revision: ++revision, signals: controls ? { ...controls, ...snapshot } : snapshot,
      steps: changed && stepMs ? capture ? Array(total).fill(0) : starts : undefined });
  }
  return {
    get held() {
      return frame && frame.domains.effects === limit / 1000;
    },
    inspect: () => structuredClone({
      version: graph.version, visit, revision: frame?.revision ?? 0, observationRevision: frame?.observationRevision ?? 0,
      pending: revision !== (frame?.revision ?? 0), pendingObservations: observations?.pending ?? [],
      operators: Object.entries(graph.operators).map(([id, node]) => ({ id, op: node.op, inputs: node.inputs, bind: node.bind, context: node.context })),
      signals: frame?.values, dependencies: compiled?.dependencies, time: frame?.t, clocks: frame?.domains,
      domains: [...new Set(["narrative", ...(continuous ? ["ambient"] : []), ...(stepMs ? ["step"] : []), ...compiled?.domains ?? []])],
      paused: clock.paused !== undefined, workerUs, failure: failure?.message,
    }),
    control(action, elapsed, ms) {
      if (action === "pause") clock.paused = narrative(elapsed);
      else if (action === "resume") { clock.offset = narrative(elapsed) - elapsed; clock.paused = undefined; }
      else if (action === "seek" && Number.isFinite(ms) && ms >= 0) {
        if (clock.paused !== undefined) clock.paused = ms;
        else clock.offset = ms - elapsed;
      } else throw new Error("Expected pause, resume or seek with nonnegative milliseconds");
      controlRevision = revision + 1;
    },
    tick(elapsedMs) {
      if (disposed || failure) return;
      try {
        player.flush();
        // One outstanding request; coalesce intermediate ticks, never queue a backlog.
        if (!pending && (frame?.revision ?? 0) === revision) sample(elapsedMs);
      } catch (error) { fail(error); }
      return failure ? undefined : frame;
    },
    remaining(elapsedMs) {
      if (failure) return 0;
      const reduced = reducedMotion();
      // Wait for the control, not for live sources to stop publishing.
      if (!frame || frame.revision < controlRevision) return 1;
      if (clock.paused !== undefined) return 0;
      const left = reduced ? 0 : (endMs ?? 0) - narrative(elapsedMs);
      if (left > 0) return left;
      const finalMs = reduced && !stepMs ? stillMs : endMs;
      return (finalMs !== undefined && frame.t !== finalMs / 1000) ||
        (continuous && reduced && frame.ambientTime !== 0) ? 1 : 0;
    },
    still() {
      if (failure) return Promise.reject(failure);
      if (disposed) return Promise.reject(new DOMException("Graph stopped", "AbortError"));
      if (pending) return pending.promise;
      const promise = new Promise((resolve, reject) => { pending = { resolve, reject }; });
      pending.promise = promise;
      try { sample(0, true); }
      catch (error) { pending.reject(error); pending = undefined; }
      return promise;
    },
    destroy() {
      disposed = true;
      pending?.reject(new DOMException("Graph stopped", "AbortError"));
      player.destroy();
    },
  };
}

if (typeof window !== "undefined") Object.assign(window, { CracktroAnimation: scheduleGraph });
