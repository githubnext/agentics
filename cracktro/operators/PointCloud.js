const turn = 2 * Math.PI;
const goldenAngle = Math.PI * (3 - Math.sqrt(5));

/** Interpolate corresponding points before rotation so the strands stay continuous on seek. */
export const PointCloud = {
  name: "PointCloud",
  version: 1,
  description: "Morph a projected strand from a sphere through a trefoil to a spiral galaxy.",
  example: { op: "PointCloud", params: { count: 120 }, bind: { shape: "track:shape", yaw: "beat * .2" } },
  inputs: {
    count: "number", canvasSize: "number", color: "color", phase: "number", radius: "number", shape: "number",
    yaw: "number", pitch: "number", twist: "number", spread: "number",
  },
  defaults: { count: 120, canvasSize: 0, color: "#ffffff", phase: 0, radius: 1, shape: 0, yaw: 0, pitch: 0, twist: 0, spread: 0 },
  validate(spec, tracks, fail) {
    const count = spec.params?.count ?? 120;
    if (spec.bind?.count !== undefined || !Number.isInteger(count) || count < 1 || count > 512)
      fail("params.count", "Expected a static point count from 1 to 512");
    const size = spec.params?.canvasSize ?? 0;
    if (spec.bind?.canvasSize !== undefined || !Number.isInteger(size) || size < 0 || size > 2048)
      fail("params.canvasSize", "Expected a static canvas size from 0 to 2048");
  },
  remount: (prev, next) => prev.count !== next.count || prev.canvasSize !== next.canvasSize,
  mount(ctx, { count, canvasSize }) {
    ctx.emit({ op: "class", id: ctx.container, className: "operator ct-cloud" });
    ctx.emit({ op: "attr", id: ctx.container, name: "aria-hidden", value: "true" });
    if (canvasSize) ctx.emit({ op: "canvas", id: ctx.container, width: canvasSize, height: canvasSize });
    const points = Array.from({ length: count }, (_, i) => {
      const seed = ctx.random(), u = (i + .5) / count, height = 1 - 2 * u;
      const point = { seed, u, height, ring: Math.sqrt(1 - height * height), longitude: i * goldenAngle };
      if (canvasSize) return point;
      const id = ctx.create("i", ctx.container, "ct-point");
      ctx.emit({ op: "styleStatic", id, name: "--index", value: String(i) });
      ctx.emit({ op: "styleStatic", id, name: "--seed", value: String(seed) });
      return {
        x: ctx.slot(id, "--x"), y: ctx.slot(id, "--y"), depth: ctx.slot(id, "--depth"),
        ...point,
      };
    });
    return { points, container: ctx.container };
  },
  update({ points, container }, t, p, { values, canvases }) {
    const size = p.canvasSize;
    let ctx;
    if (size) {
      const canvas = canvases.get(container);
      if (!canvas) return;
      ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("PointCloud requires a 2D canvas context");
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = p.color;
    }
    const knot = Math.max(0, 1 - Math.abs(p.shape - 1));
    const galaxy = Math.min(1, Math.max(0, p.shape - 1));
    const sphere = 1 - knot - galaxy;
    const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw);
    const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
    const ct = Math.cos(p.twist), st = Math.sin(p.twist);
    for (const point of points) {
      const { u, seed, ring, height, longitude } = point;
      const a = u * turn, b = longitude + p.phase;
      const cloud = sphere + p.spread * (.25 + seed);
      const strand = .66 + .27 * Math.cos(3 * a) + .065 * Math.cos(11 * a + p.phase);
      const arm = 9 * u + p.phase + .32 * (seed - .5);
      const x = cloud * ring * Math.cos(b) + knot * strand * Math.cos(2 * a) + galaxy * u * Math.cos(arm);
      const y = cloud * ring * Math.sin(b) + knot * strand * Math.sin(2 * a) + galaxy * u * Math.sin(arm);
      const z = cloud * height + knot * (.38 * Math.sin(3 * a) + .065 * Math.sin(11 * a + p.phase))
        + galaxy * (seed - .5) * .22 * (1 - u);
      const side = cy * x + sy * z, back = cy * z - sy * x;
      const up = cp * y - sp * back, depth = sp * y + cp * back;
      const scale = p.radius * (1 + .16 * depth);
      const px = scale * (ct * side - st * up), py = scale * (st * side + ct * up);
      const d = Math.max(0, Math.min(1, .5 + .5 * depth));
      if (ctx) {
        ctx.globalAlpha = .23 + d * .77;
        ctx.beginPath();
        ctx.arc(size * (.5 + px / 3.25), size * (.5 + py / 3.25), size / 224 * (.38 + d * .92 + seed * .22), 0, turn);
        ctx.fill();
      } else {
        values[point.x] = px;
        values[point.y] = py;
        values[point.depth] = d;
      }
    }
  },
};
