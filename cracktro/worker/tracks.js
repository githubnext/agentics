const factors = {
  step: () => 0,
  linear: x => x,
  smooth: x => x * x * (3 - 2 * x),
  ramp: x => Math.expm1(x) / Math.expm1(1),
};

function sample(keys, row) {
  if (!keys.length) return 0;
  if (row <= keys[0].row) return keys[0].value;
  if (row >= keys.at(-1).row) return keys.at(-1).value;
  let lo = 0, hi = keys.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >>> 1;
    if (keys[mid].row <= row) lo = mid;
    else hi = mid;
  }
  const a = keys[lo], b = keys[hi];
  const f = factors[a.interp ?? "step"]((row - a.row) / (b.row - a.row));
  return a.value + f * (b.value - a.value);
}

export function trackPosition(score) {
  const bpm = score?.bpm, rowsPerBeat = score?.rowsPerBeat;
  return t => {
    const beat = t * bpm / 60;
    return { beat, row: beat * rowsPerBeat };
  };
}

/** Compile immutable key order once; sampling never depends on the previous row. */
export function compileTracks(score, fail) {
  const entries = [];
  for (const [name, keys] of Object.entries(score?.tracks ?? {})) {
    const path = `tracks.${name}`;
    if (!Array.isArray(keys)) {
      fail(path, "Expected key array");
      continue;
    }
    const rows = new Set(), sorted = [];
    for (const [i, key] of keys.entries()) {
      if (!Number.isFinite(key?.row) || !Number.isFinite(key?.value) ||
          (key.interp !== undefined && (typeof key.interp !== "string" || !Object.hasOwn(factors, key.interp))))
        fail(`${path}.${i}`, "Invalid track key");
      else if (rows.has(key.row)) fail(`${path}.${i}`, "Duplicate row");
      else {
        rows.add(key.row);
        sorted.push({ ...key });
      }
    }
    entries.push([name, sorted.sort((a, b) => a.row - b.row)]);
  }
  const position = trackPosition(score);
  return t => {
    const { beat, row } = position(t), tracks = Object.create(null);
    for (const [name, keys] of entries) tracks[name] = sample(keys, row);
    return { t, beat, bar: beat / 4, row, tracks };
  };
}
