/// <reference path="./runtime.d.ts" />
/// <reference path="./sketch.d.ts" />
interface Window { CracktroCAD: typeof CracktroCAD }

/** Parametric mechanical models compiled into one Cracktro3D scene. See cracktrocad.md. */
declare namespace CracktroCAD {
  type Vector = [x: number, y: number, z: number];
  type Point = [number, number];
  type Color = `#${string}`;
  type Signal = `--${string}`;
  /** A signal name gives the raw value; a range maps 0..1 to `from`..`to`. */
  type Motion = Signal | { signal: Signal; from: number; to: number };
  /** Rectangle when `size` is set (`radius` rounds it), otherwise a circle. */
  type Hole = { at: Point; size: Point; radius?: number } | { at: Point; radius: number };
  type Side = "front" | "back" | "left" | "right" | "top" | "bottom";
  type Shape =
    | { shape: "box"; size: Vector; radius?: number; holes?: Hole[] }
    | { shape: "cylinder"; radius: number; height: number; bore?: number }
    | { shape: "cone"; radius: number; height: number; tip?: number }
    | { shape: "sphere"; radius: number }
    | { shape: "extrude"; profile: Point[]; depth: number; holes?: Hole[] }
    | { shape: "revolve"; profile: Point[] }
    | { shape: "gear"; teeth: number; module: number; depth: number; bore?: number }
    | { shape: "housing"; size: Vector; wall: number; floor?: number; radius?: number;
        cutouts?: (Hole & { side: Exclude<Side, "top"> })[] };
  interface Placement {
    id: string;
    position?: Vector;
    /** Degrees, applied X, then Y, then Z. */
    rotation?: Vector;
    /** Parent-space offset at explosion 1. */
    explode?: Vector;
    bind?: { visible?: Signal; explosion?: Motion } & Partial<Record<`${"position" | "rotation"}.${"x" | "y" | "z"}`, Motion>>;
    parts?: Part[];
  }
  /** Color a part with the shader engine's presets or typed node graph, projected through `face`. */
  interface Finish {
    shader: "flow" | "heatmap" | "pulse" | "reveal" | { nodes: Record<string, { op: string; inputs?: (number | number[] | string)[] }>; output: string };
    params?: Record<string, number | number[] | Color>;
    /** Raw signal values for float parameters. */
    bind?: Record<string, Signal>;
    face?: Side;
    /** Opacity over the lit part, 0..1. */
    strength?: number | Signal;
  }
  /** Hand-drawn CracktroSketch mark that follows its part. */
  type Annotation = { part: string; side?: Side; progress?: number | Motion; brush?: CracktroSketch.Brush; color?: Color } & (
    | { kind: "callout"; text: string; at?: Vector; offset?: Point }
    | { kind: "arrow" | "connector" | "comparison" | "measurement"; to: string; at?: Vector; toAt?: Vector; text?: string }
    | { kind: "box" | "circle" | "bracket" | "cross" | "check"; text?: string });
  type Part = Placement & ((Shape & { color?: Color; opacity?: number; finish?: Finish }) | { parts: Part[] });
  interface Drawing { fit?: number; paper?: Color; ink?: Color }
  type View =
    | "blueprint" | "isometric" | "perspective"
    | Drawing & { mode: "blueprint"; sides?: Side[]; grid?: boolean; hidden?: number }
    | Drawing & { mode?: "isometric"; azimuth?: number; orbit?: Motion }
    | Drawing & { mode: "perspective"; azimuth?: number; elevation?: number; fov?: number; orbit?: Motion };
  interface Spec {
    /** Label only; lengths are never converted. */
    units?: "mm" | "cm" | "m" | "in";
    segments?: number;
    view?: View;
    parts: Part[];
    explosion?: number | Motion;
    dimensions?: { part: string; axis: "x" | "y" | "z"; offset?: number; side?: Side }[];
    annotations?: Annotation[];
  }
  interface Compiled {
    scene: { objects: object[]; [key: string]: unknown };
    options: { [key: string]: unknown };
    labels: { id: string; node: string; at: number[]; text: string; value: number }[];
    annotations: { id: string; kind: string; node: string; to?: string; [key: string]: unknown }[];
    measurements: { units: string; bounds: { min: number[]; max: number[] };
      parts: Record<string, { size: number[]; volume: number }> };
  }
  const LIMITS: Readonly<Record<"parts" | "depth" | "vertices" | "holes" | "profile" | "facePoints" | "dimensions" | "annotations" | "finishes" | "minLength" | "maxLength", number>>;
  function compile(spec: Spec, options?: { [key: string]: unknown }): Compiled;
  function slide(host: HTMLElement, spec: Spec, options?: { [key: string]: unknown }): ReturnType<CracktroDeck.API["scene3D"]>;
}
