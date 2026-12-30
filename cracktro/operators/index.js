import { StepRise } from "./StepRise.js";
import { PointCloud } from "./PointCloud.js";
import { Ambient } from "./Ambient.js";

/** All definitions are trusted source modules. Documents select names, never URLs. */
export const operators = {
  Ambient,
  StepRise,
  PointCloud,
  Layer: {
    name: "Layer", inputs: { layers: "layer[]", host: "bool" }, defaults: { host: false },
    description: "Group ordered child layers under a shared CSS context.",
    example: { op: "Layer", inputs: { layers: ["near", "far"] } },
    hostContext: params => params.host,
    remount: (prev, next) => prev.host !== next.host,
    mount(ctx) {
      if (ctx.container !== 0) ctx.emit({ op: "class", id: ctx.container, className: "operator ct-layer" });
    },
    update() {},
  },
  Host: {
    name: "Host", inputs: { host: "bool" }, defaults: { host: false },
    description: "Expose clock or track values on a container, or its existing host with host: true.",
    example: { op: "Host", context: { "--phase": "expr:sin(t)" } },
    mount(ctx) { return ctx.container; },
    hostContext: params => params.host,
    remount: (prev, next) => prev.host !== next.host,
    update() {},
  },
};
