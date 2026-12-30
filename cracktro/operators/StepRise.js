/** One host slot per cumulative reveal. The presenter supplies start times, never code. */
export const StepRise = {
  name: "StepRise",
  version: 1,
  description: "Replay the reveal track independently from each presenter step.",
  example: { op: "StepRise", params: { count: 3 }, context: { "--kicker": "track:kicker" } },
  inputs: { count: "number" },
  defaults: { count: 1 },
  hostContext: () => true,
  validate(spec, tracks, fail) {
    const count = spec.params?.count ?? 1;
    if (spec.bind?.count !== undefined || !Number.isInteger(count) || count < 1 || count > 4096)
      fail("params.count", "Expected a static step count from 1 to 4096");
    if (!Array.isArray(tracks?.tracks?.reveal) || !tracks.tracks.reveal.length)
      fail("op", "StepRise requires a nonempty reveal track");
  },
  remount: (prev, next) => prev.count !== next.count,
  mount(ctx, { count }) {
    return Array.from({ length: count }, (_, i) => ctx.slot(ctx.container, `--reveal-${i + 1}`));
  },
  update(slots, t, params, frame) {
    const starts = frame.inputs.get("steps");
    for (const [i, slot] of slots.entries()) {
      const start = starts?.[i];
      if (Number.isFinite(start) && t >= start) frame.values[slot] = frame.sample(t - start).tracks.reveal;
    }
  },
};
