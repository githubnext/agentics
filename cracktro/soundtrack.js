import { hash, random } from "./operators/Ambient.js";

const scales = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10], pentatonic: [0, 2, 4, 7, 9],
};
const keys = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const limits = { gain: [0, .1], cutoff: [40, 16000], pan: [-1, 1], intensity: [0, 1] };
const instruments = ["chip", "bass", "kick", "pad", "air", "drone", "bloom", "pluck", "glass", "bell", "pulse", "texture", "mechanical", "tambour"];
const poses = ["x", "y", "z", "rx", "ry", "rz", "scale", "opacity", "intensity", "strength", "seed", "phase", "variation"];
// Field-drum strokes, written as motif degrees 1-5.
const tap = 1, coup = 2, fla = 3, ra = 4, roulement = 5;
const flam = .025;
const between = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
const record = x => !!x && typeof x === "object" && !Array.isArray(x);
const check = (ok, path) => {
  if (!ok) throw new TypeError(`Invalid soundtrack: ${path}`);
};
const channel = name => typeof name === "string" && /^--[\w-]+$/.test(name);

/** Compile data once, before creating any audio nodes. */
export function compileSoundtrack(score) {
  check(record(score), "score");
  const { seed = 0, bpm = 120, key = "C", scale = "major", motifs = {}, bands = {}, slides = {} } = score;
  check(Number.isSafeInteger(seed) && between(bpm, 30, 240) && keys.includes(key) &&
    Object.hasOwn(scales, scale) && record(motifs) && record(bands) && record(slides), "settings");
  const steps = scales[scale], root = 48 + keys.indexOf(key);
  const phrases = new Map(), strokes = new Map();
  for (const [id, m] of Object.entries(motifs)) {
    check(Array.isArray(m?.degrees) && between(m.degrees.length, 1, 64), `motifs.${id}`);
    strokes.set(id, m.degrees);
    phrases.set(id, m.degrees.map(d => {
      if (d === null) return null;
      check(Number.isInteger(d) && between(d, 1, 24), `motifs.${id}.degrees`);
      return root + steps[(d - 1) % steps.length] + 12 * Math.floor((d - 1) / steps.length);
    }));
  }
  function layers(scope, rows) {
    check(record(rows) && Object.keys(rows).length <= 12, scope);
    return Object.entries(rows).map(([name, row]) => {
      const id = `${scope}:${name}`;
      check(name && instruments.includes(row?.instrument), id);
      const { instrument, notes, motif, transpose = 0, gain = .025, pan = 0, cutoff = 1800,
        everyBars = 1, beats = 1, probability = 1, delay = 0, cue, sync, bind = {} } = row;
      check(record(bind) && between(gain, 0, .1) && between(pan, -1, 1) && between(cutoff, 40, 16000) &&
        between(transpose, -24, 24) && between(probability, 0, 1) && between(beats, .25, 64) &&
        between(everyBars, .0625, 64) && between(delay, 0, .05), id);
      const bindings = Object.entries(bind);
      for (const [param, b] of bindings) {
        const path = `${id}.bind.${param}`;
        check(Object.hasOwn(limits, param) && record(b) &&
          (b.ambient === undefined ? channel(b.source) || ["t", "ambientTime"].includes(b.source) : b.source === undefined && typeof b.ambient === "string" &&
            b.ambient && poses.includes(b.component)), path);
        const { input = [0, 1], range, smooth = .08 } = b;
        check(Array.isArray(input) && input.length === 2 && input.every(Number.isFinite) && input[0] < input[1] &&
          Array.isArray(range) && range.length === 2 && range.every(v => between(v, ...limits[param])) &&
          between(smooth, .005, 5), path);
      }
      if (cue !== undefined) {
        check(scope.startsWith("slide:") && record(cue) && motif === undefined &&
          ["step", "beat", "row", "source"].filter(k => k in cue).length === 1 &&
          ("source" in cue ? channel(cue.source) && Number.isFinite(cue.above) &&
            between(cue.hysteresis ?? .05, 0, 1e6) && between(cue.cooldown ?? 1, .1, 3600) :
            "step" in cue ? Number.isInteger(cue.step) && cue.step > 0 : between(cue.beat ?? cue.row, 0, 1e9)), `${id}.cue`);
      }
      const unpitched = ["kick", "air", "texture", "mechanical", "tambour"].includes(instrument);
      const drum = instrument === "tambour";
      const sustained = ["pad", "air", "drone"].includes(instrument);
      check(sync === undefined || (sync === "deck" && !sustained && !cue), `${id}.sync`);
      check(!delay || (!sustained && !cue), `${id}.delay`);
      check(!sustained || (!cue && motif === undefined && row.everyBars === undefined && probability === 1), id);
      const alternatives = motif === undefined ? [] : [motif].flat();
      check(motif === undefined || (alternatives.length && (!unpitched || drum) && notes === undefined), `${id}.motif`);
      const lines = alternatives.map(key => {
        check(phrases.has(key), `${id}.motif`);
        const line = (drum ? strokes : phrases).get(key);
        check(!drum || line.every(d => d === null || d <= roulement), `${id}.motif: tambour strokes are 1-5`);
        check(line.length * beats <= everyBars * 4, `${id}.everyBars`);
        return line;
      });
      const chord = drum ? [coup] : unpitched ? [0] : notes;
      check(unpitched ? notes === undefined : lines.length || (Array.isArray(chord) && between(chord.length, 1, 8)), `${id}.notes`);
      const pitches = lines.length ? lines.flat().filter(n => n !== null) : chord;
      check(unpitched || pitches.every(n => Number.isInteger(n) && between(n + transpose, 0, 127)), `${id}.pitch`);
      return { id, seed: hash(JSON.stringify([seed, scope, name])), instrument, unpitched, sustained, chord, lines, bind,
        transpose, gain, pan, cutoff, bindings, cue, sync, probability, delay, period: everyBars * 240 / bpm, spacing: beats * 60 / bpm };
    });
  }
  const deck = layers("deck", score.layers ?? {});
  const groups = new Map(Object.entries(bands).map(([k, v]) => [k, layers(`band:${k}`, v)]));
  const visits = new Map(Object.entries(slides).map(([k, v]) => [k, v === false ? null : layers(`slide:${k}`, v)]));
  return slide => {
    const local = visits.get(slide.id);
    return local === null ? [] : [...deck, ...(groups.get(slide.group) ?? []), ...(local ?? [])];
  };
}

/** The seeded phrase for a bar, or undefined when probability rests it. */
function phraseAt(spec, bar, intensity) {
  if (random(spec.seed, bar) >= spec.probability) return;
  const n = spec.lines.length;
  const choice = spec.bind.intensity ? Math.min(n - 1, Math.floor(intensity * n))
    : (bar + Math.floor(random(spec.seed, -1) * n)) % Math.max(n, 1);
  return n ? spec.lines[choice] : [spec.chord];
}

/**
 * Deterministic preview in seconds from entry. Sustains start at 0; step cues
 * need rehearsed stepTimes. A fixed frame applies bindings instead of intensity.
 */
export function soundtrackPlan(score, slide, { seconds = 60, intensity = 1, frame, stepTimes = {} } = {}) {
  check(between(seconds, 0, 3600) && between(intensity, 0, 1), "preview duration or intensity");
  check(frame === undefined || (record(frame) && record(frame.values)), "preview frame.values");
  check(record(stepTimes) && Object.entries(stepTimes).every(([step, at]) =>
    /^[1-9]\d*$/.test(step) && Number.isSafeInteger(Number(step)) && Number.isFinite(at) && at >= 0), "preview stepTimes");
  const events = [];
  for (const spec of compileSoundtrack(score)(slide)) {
    const params = frame && layerParams(spec, frame);
    if (params && (params.missing || !params.gain || !params.intensity)) continue;
    if (spec.sustained || spec.cue) {
      if (spec.cue && !Object.hasOwn(stepTimes, spec.cue.step)) continue;
      const at = spec.sustained ? 0 : stepTimes[spec.cue.step];
      if (at < seconds || spec.sustained)
        events.push({ layer: spec.id, at, notes: spec.unpitched ? [] : spec.chord.map(n => n + spec.transpose) });
      continue;
    }
    for (let bar = 0; bar * spec.period < seconds; bar++) {
      phraseAt(spec, bar, params?.intensity ?? intensity)?.forEach((note, i) => {
        const at = bar * spec.period + i * spec.spacing + spec.delay;
        if (note !== null && at < seconds)
          events.push({ layer: spec.id, at, notes: spec.unpitched ? [] : [note].flat().map(n => n + spec.transpose) });
      });
    }
  }
  return events.sort((a, b) => a.at - b.at);
}

function mapValue(b, frame, inputs) {
  const value = b.ambient ? frame?.ambient?.[b.ambient]?.[b.component] :
    channel(b.source) ? frame?.values[b.source] ?? inputs?.[b.source] : frame?.[b.source];
  if (!Number.isFinite(value)) return;
  const [lo, hi] = b.input ?? [0, 1], [a, z] = b.range;
  return a + (z - a) * Math.min(1, Math.max(0, (value - lo) / (hi - lo)));
}

function layerParams(spec, frame, inputs) {
  const params = { gain: spec.gain, cutoff: spec.cutoff, pan: spec.pan, intensity: 1, missing: false };
  for (const [key, b] of spec.bindings) {
    const value = mapValue(b, frame, inputs);
    if (value !== undefined) params[key] = value;
    else if (!b.ambient) params.missing = true;
  }
  return params;
}

/** A rope-tensioned field drum: a falling body tone under band-passed snare noise. */
function drumHit(out, rate, at, level, snare, seed) {
  const w = 2 * Math.PI * 1900 / rate, alpha = Math.sin(w) / 1.4, a0 = 1 + alpha;
  const b = alpha / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - alpha) / a0;
  let phase = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const start = Math.round(at * rate), length = Math.round(.32 * rate);
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    phase += 2 * Math.PI * (150 + 70 * Math.exp(-t / .018)) / rate;
    const x = random(seed, i) * 2 - 1, y = b * (x - x2) - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    const attack = Math.min(1, t / .0015), release = Math.min(1, (length - i) / (.02 * rate));
    // Wrapping keeps the tail of a looped roll continuous.
    out[(start + i) % out.length] += level * attack * release *
      (.75 * Math.sin(phase) * Math.exp(-t / .075) + snare * 1.6 * y * Math.exp(-t / .055));
  }
}

// `lead` is the flam gap in buffer time, so retuning the drum keeps it at 25 ms.
function drumBuffer(ac, stroke, lead) {
  const seed = hash(`tambour:${stroke}`), roll = stroke >= ra, hits = 18, gap = 1 / 21;
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * (roll ? hits * gap : .34 + lead)), ac.sampleRate);
  const out = buffer.getChannelData(0), rate = ac.sampleRate;
  if (roll) for (let i = 0; i < hits; i++)
    drumHit(out, rate, i * gap + .004 * random(seed, i), i % 2 ? .3 : .38, .9, hash(`${seed}:${i}`));
  else {
    if (stroke === fla) drumHit(out, rate, 0, .3, .7, hash(`${seed}:grace`));
    drumHit(out, rate, lead, stroke === tap ? .38 : 1, stroke === tap ? .5 : .8, seed);
  }
  return buffer;
}

// The interval only fills a short audio queue. All positions derive from the presentation clock.
export function createSoundtrack(score, kit, read) {
  const select = compileSoundtrack(score), live = new Map(), voices = new Set();
  let slide, timer, buffer, offset, downbeat;
  const drums = new Map();
  let voiceLimitHit = false;
  const positions = new Map();
  function retire(layer, fade = .06) {
    const t = kit.ac.currentTime;
    const g = layer.level.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + fade);
    let pending;
    for (const [src, { start, cursor }] of layer.sources) {
      if (start > t) pending ??= cursor;
      src.stop(start > t ? t : t + fade);
    }
    // A pause cancels the lookahead, not the musical time it covers.
    if (pending) Object.assign(positions.get(layer.spec), pending);
    if (!layer.sources.size) layer.level.disconnect();
    live.delete(layer.spec);
  }
  function clear(fade) {
    for (const layer of live.values()) retire(layer, fade);
    offset = undefined;
  }
  function mount(spec, time) {
    const ac = kit.ac, level = ac.createGain(), filter = ac.createBiquadFilter(), pan = ac.createStereoPanner?.();
    level.gain.value = 0;
    filter.frequency.value = spec.cutoff;
    filter.connect(pan || level);
    pan?.connect(level);
    level.connect(kit.dry);
    const layer = { spec, level, filter, pan, sources: new Map(), values: {} };
    if (!positions.has(spec)) positions.set(spec, { origin: spec.sync === "deck" ? downbeat : time, next: 0, last: -Infinity, armed: true });
    live.set(spec, layer);
    return layer;
  }
  function play(layer, notes, t, cursor) {
    const { spec: s, filter, sources } = layer, ac = kit.ac;
    const attack = { start: t, cursor };
    const add = src => {
      sources.set(src, attack);
      voices.add(src);
      src.onended = () => {
        sources.delete(src);
        voices.delete(src);
        src.disconnect();
        if (!sources.size && live.get(s) !== layer) layer.level.disconnect();
      };
    };
    const kind = s.instrument;
    const partials = kind === "glass" ? [1, 2.01] : kind === "bell" ? [1, 2.76, 5.4] : [1];
    if (voices.size + notes.length * partials.length > 32) {
      voiceLimitHit = true;
      return;
    }
    if (kind === "kick") {
      add(kit.osc("sine", 155, t, .22, 1, { f1: 48, dest: filter, a: .002 }));
      return;
    }
    if (kind === "tambour") {
      const stroke = notes[0], roll = stroke >= ra;
      const speed = 2 ** (s.transpose / 12), lead = stroke === fla ? flam * speed : 0;
      const key = `${Math.min(stroke, ra)}:${lead}`;
      if (!drums.has(key)) drums.set(key, drumBuffer(ac, Math.min(stroke, ra), lead));
      const src = ac.createBufferSource(), g = ac.createGain();
      src.buffer = drums.get(key);
      src.playbackRate.value = speed;
      src.loop = roll;
      // A roulement fills the rests up to the next stroke, or the end of the phrase.
      let slots = 1;
      if (stroke === roulement && cursor?.line)
        while (cursor.index + slots < cursor.line.length && cursor.line[cursor.index + slots] === null) slots++;
      const dur = !roll ? src.buffer.duration / speed : stroke === ra ? Math.min(.2, s.spacing * .9) : slots * s.spacing;
      const start = stroke === fla ? Math.max(ac.currentTime, t - flam) : t;
      attack.start = start;
      g.gain.setValueAtTime(1.8, start);
      if (roll) {
        g.gain.setValueAtTime(1.8, start + dur * .8);
        g.gain.linearRampToValueAtTime(0, start + dur);
      }
      src.connect(g);
      g.connect(filter);
      src.start(start);
      src.stop(start + dur);
      add(src);
      return;
    }
    if (s.unpitched) {
      if (!buffer) {
        buffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = random(score.seed ?? 0, i) * 2 - 1;
      }
      const src = ac.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      if (s.sustained) src.connect(filter);
      else {
        const g = ac.createGain(), dur = kind === "mechanical" ? .055 : .65;
        kit.env(g, t, .004, .7, dur);
        src.connect(g);
        g.connect(filter);
      }
      src.start(t, random(s.seed, positions.get(s).next) * 2);
      if (!s.sustained) src.stop(t + (kind === "mechanical" ? .07 : .7));
      add(src);
      return;
    }
    for (const note of notes) {
      const hz = kit.hz(note + s.transpose + (kit.style.transpose ?? 0));
      if (kind === "chip" || kind === "bass") {
        // Beat-relative gates leave a gap even on a fast sixteenth-note run.
        const bass = kind === "bass", dur = Math.min(bass ? .42 : .28, s.spacing * .85);
        const src = ac.createOscillator(), envelope = ac.createGain();
        src.type = bass ? "triangle" : "square";
        src.frequency.value = hz;
        envelope.gain.setValueAtTime(0, t);
        envelope.gain.linearRampToValueAtTime(bass ? 1.5 : 1.8, t + .005);
        envelope.gain.linearRampToValueAtTime(bass ? .9 : 1.3, t + dur * .7);
        envelope.gain.linearRampToValueAtTime(0, t + dur);
        src.connect(envelope);
        envelope.connect(filter);
        src.start(t);
        src.stop(t + dur);
        add(src);
      } else if (kind === "bloom") {
        // Compensate the half-level dry bus so a single soft lead can carry over the sustained voices.
        const src = ac.createOscillator(), envelope = ac.createGain();
        src.type = "sine";
        src.frequency.value = hz;
        envelope.gain.setValueAtTime(0, t);
        envelope.gain.linearRampToValueAtTime(2, t + .18);
        envelope.gain.linearRampToValueAtTime(1, t + .65);
        envelope.gain.linearRampToValueAtTime(0, t + 1.85);
        src.connect(envelope);
        envelope.connect(filter);
        src.start(t);
        src.stop(t + 1.85);
        add(src);
      } else if (s.sustained) {
        const src = ac.createOscillator();
        src.type = kit.style.wave || (kind === "pad" ? "triangle" : "sine");
        src.frequency.value = hz;
        src.connect(filter);
        src.start(t);
        add(src);
      } else partials.forEach((ratio, i) => {
        const dur = kind === "pulse" ? .16 : kind === "pluck" ? .45 : 1.8;
        add(kit.osc(dur < 1 ? "triangle" : "sine", hz * ratio, t, dur / ratio ** .4,
          .8 / (1 + 4 * i), { dest: filter, a: kind === "glass" ? .035 : .008 }));
      });
    }
  }
  function triggered(cue, position, frame, inputs, time, step) {
    if ("source" in cue) {
      const v = frame?.values[cue.source] ?? inputs?.[cue.source];
      if (!Number.isFinite(v)) return false;
      if (v < cue.above - (cue.hysteresis ?? .05)) position.armed = true;
      if (!position.armed || v < cue.above) return false;
      position.armed = false;
      if (time - position.last < (cue.cooldown ?? 1)) return false;
    } else {
      if (position.last !== -Infinity) return false;
      if ("step" in cue) {
        if (step !== cue.step) return false;
      } else {
        if (!frame || !("beat" in cue ? frame.beat >= cue.beat : frame.row >= cue.row)) return false;
      }
    }
    position.last = time;
    return true;
  }
  function pump() {
    const { paused, time, frame, duck, step } = read();
    const ac = kit.ac;
    if (paused || ac.state !== "running") return clear(0);
    downbeat ??= time;
    const t = ac.currentTime;
    if (offset === undefined || Math.abs(t - time - offset) > .05) offset = t - time;
    const inputs = frame?.inputs;
    for (const spec of active) {
      const layer = live.get(spec) ?? mount(spec, time);
      const position = positions.get(spec);
      const params = layerParams(spec, frame, inputs);
      const automate = (name, param, value, smooth) => {
        if (!param || layer.values[name] === value) return;
        layer.values[name] = value;
        param.setTargetAtTime(value, t, smooth);
      };
      automate("cutoff", layer.filter.frequency, params.cutoff, spec.bind.cutoff?.smooth ?? .08);
      automate("pan", layer.pan?.pan, params.pan, spec.bind.pan?.smooth ?? .08);
      const gain = params.missing ? 0 : params.gain * params.intensity * Math.min(1, kit.style.volume ?? 1) / (spec.chord?.length || 1);
      const attack = spec.sustained || spec.bind.gain || spec.bind.intensity ? .08 : .01;
      automate("gain", layer.level.gain, duck ? gain * .12 : gain, duck ? .015 : spec.bind.gain?.smooth ?? spec.bind.intensity?.smooth ?? attack);
      // A worker frame may still be in flight. Don't consume cues or lookahead slots before it arrives.
      if (params.missing) continue;
      if (spec.sustained) {
        if (!layer.sources.size) play(layer, spec.chord, t + .01);
      } else if (spec.cue) {
        if (triggered(spec.cue, position, frame, inputs, time, step) && gain > 0) play(layer, spec.chord, t + .01);
      } else {
        // Skip missed bars after a stall. Never burst through an unbounded backlog.
        const elapsed = time - position.origin;
        position.next = Math.max(position.next, Math.floor(elapsed / spec.period));
        while (position.line || position.next * spec.period <= elapsed + .1) {
          if (!position.line) {
            const bar = position.next++;
            position.line = phraseAt(spec, bar, params.intensity);
            if (!position.line) continue;
            position.start = bar * spec.period;
            position.index = 0;
          }
          const at = position.start + position.index * spec.spacing;
          if (at > elapsed + .1) break;
          const { line, index, start, next } = position;
          const note = line[index];
          if (note !== null && at + spec.delay >= elapsed - .04 && gain > 0)
            play(layer, Array.isArray(note) ? note : [note], Math.max(t + .005, position.origin + at + offset + .04) + spec.delay,
              { line, index, start, next });
          if (++position.index === line.length) position.line = undefined;
        }
      }
    }
  }
  let active = [];
  function refresh() {
    if (!active.length || kit.muted || kit.style.music === false || kit.style.volume === 0 || read().hidden || !kit.ac) {
      clearInterval(timer);
      timer = undefined;
      clear(0);
    } else {
      timer ??= setInterval(pump, 25);
      pump();
    }
  }
  return {
    get voiceLimitHit() { return voiceLimitHit; },
    playStep(step) {
      if (!(step > 0) || kit.muted || kit.style.music === false || !active.some(spec =>
        spec.cue?.step === step && (positions.get(spec)?.last ?? -Infinity) === -Infinity)) return false;
      // Observe the accepted step before another input can advance past it.
      refresh();
      return true;
    },
    enter(next, previousTime) {
      slide = next;
      active = select(slide);
      const time = read().time;
      if (!active.length) downbeat = undefined;
      else if (downbeat !== undefined) downbeat += time - previousTime;
      for (const [spec, position] of positions) {
        if (spec.id.startsWith("slide:") || !active.includes(spec)) {
          if (live.has(spec)) retire(live.get(spec));
          positions.delete(spec);
        } else position.origin += time - previousTime;
      }
      offset = undefined;
      refresh();
    },
    refresh,
  };
}

if (typeof window !== "undefined") Object.assign(window, { CracktroSoundtrack: createSoundtrack });
