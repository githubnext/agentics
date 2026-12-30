/// <reference path="./runtime.d.ts" />
interface Window { CracktroSketch: typeof CracktroSketch }

declare namespace CracktroSketch {
  type Frame = CracktroDeck.SlideFrame;
  type Signal = `--${string}`;
  type Binding<T> = T | Signal | ((frame: Frame) => T);
  type Point = [number, number];
  type Brush = "pencil" | "pen" | "marker" | "chalk" | "highlighter" | "correction" | "ink" | "engraving";
  type Fill = "none" | "solid" | "hatch" | "crosshatch" | "stipple" | "scribble" | "irregular";
  interface Style {
    brush?: Brush; seed?: string | number; weight?: number; color?: string; roughness?: number;
    passes?: number; bowing?: number; overshoot?: number; broken?: number; pressure?: number; taper?: number;
    fill?: Fill; fillColor?: string; fillOpacity?: number; spacing?: number; angle?: number;
  }
  interface Coordinates {
    points?: Point[]; d?: string; x?: number; y?: number; width?: number; height?: number;
    cx?: number; cy?: number; rx?: number; ry?: number; closed?: boolean; headSize?: number;
  }
  interface Identity {
    id: string; kind: "line" | "polyline" | "curve" | "arrow" | "rect" | "ellipse" | "path";
  }
  interface Stroke {
    d: string; width: number; color: string; opacity: number; role: "fill" | "stroke"; fill?: string;
  }
  const brushes: Readonly<Record<Brush, Readonly<Style & { opacity: number }>>>;
  function geometry(spec: Identity & Coordinates & Style): { d: string; strokes: Stroke[] };
  type Fields = Style & Coordinates;
  type Shape = Identity & { [K in keyof Fields]: Binding<Fields[K]> } & {
    role?: string; key?: string; domId?: string; members?: string[]; construction?: boolean;
    anchors?: Binding<Record<string, Point>>; transform?: Binding<string>;
    progress?: Binding<number>; opacity?: Binding<number>; erase?: Binding<number>;
    shade?: Binding<number>; retrace?: Binding<number>; pause?: number;
    morph?: { progress: Binding<number>; to: Partial<Fields> };
    ambient?: boolean; uncertainty?: boolean; legend?: string;
  };
  type Target = Element | Range | Point | { x: number; y: number; width?: number; height?: number }
    | { host: HTMLElement; point: ArrayLike<number> | null } | null;
  interface Annotation {
    id: string; kind: "underline" | "highlight" | "strike" | "correction" | "cross" | "check" |
      "box" | "circle" | "bracket" | "arrow" | "connector" | "margin" | "callout" | "comparison" | "measurement" | "uncertainty";
    target: Target | ((frame: Frame) => Target); to?: Target | ((frame: Frame) => Target);
    text?: string | ((frame: Frame) => string); fontSize?: number; bend?: number; padding?: number;
    brush?: Brush; seed?: string | number; color?: string; weight?: number; roughness?: number;
    progress?: Binding<number>; opacity?: Binding<number>;
  }
  interface Drawing { render(frame: Frame): void; destroy(): void }
  interface Options {
    seed?: string | number; brush?: Brush; scaffolding?: Binding<number>;
    tokens?: { ink?: string; colors?: Record<string, string> };
  }
  interface Output extends Options {
    host: SVGSVGElement; shapes: Shape[];
    annotations?: (Omit<Annotation, "target" | "to"> & { target: Annotation["target"] | string; to?: Annotation["to"] | string })[];
  }
  function scene(svg: SVGSVGElement, shapes: Shape[], options?: Options): Drawing & {
    path(id: string): SVGPathElement; anchor(id: string, name?: string): { x: number; y: number };
  };
  function mount(svg: SVGSVGElement, spec: Omit<Output, "host">): {
    enter(): void; resume(): void; leave(): void; tick(t: number, frame: Frame): void; still(): void; remaining(): number;
  };
  function annotate(svg: SVGSVGElement, spec: Annotation): Drawing & { el: SVGGElement };
  function check(svg: SVGSVGElement, shapes: Shape[], frame: Frame): string[];
  function fromMark(mark: CracktroViz.Mark, style?: Partial<Shape>): Shape;
  function connector(mark: { id: string; parts: unknown[] }, style?: Partial<Shape>): Shape;
  function sequence(progress: number, weights: number[], pause?: number): number[];
  function distribute(shape: Shape, offsets: Point[], progress?: Binding<number>): Shape[];
  function illustration(kind: string, options: { id: string; parts?: Record<string, Partial<Shape>>; [key: string]: unknown }): Shape[];
  const behaviors: {
    flow(points: Binding<Point[]>, progress: Binding<number>): Binding<Point>;
    deformation(points: Binding<Point[]>, sag: Binding<number>): Binding<Point[]>;
    attraction(point: Binding<Point>, center: Binding<Point>, strength: Binding<number>): Binding<Point>;
    repulsion(point: Binding<Point>, center: Binding<Point>, strength: Binding<number>): Binding<Point>;
    clustering(points: Binding<Point[]>, centers: Binding<Point[]>, assignments: Binding<number[]>, strength: Binding<number>): Binding<Point[]>;
  } & Record<"accumulation" | "growth" | "propagation" | "stress" | "fracture" | "multiplication" |
    "decay" | "recovery" | "kineticTexture" | "ambient", (...inputs: Binding<number>[]) => Binding<number>>;
  interface Prediction {
    index: number; values: (number | null)[]; actual: number[] | null; revealed: boolean; committed: boolean; fallback: boolean;
  }
  function prediction(host: SVGSVGElement, options: {
    actual: number[]; fallback?: number[]; missing?: Point; kind?: "curve" | "points";
    x?: number; y?: number; width?: number; height?: number; label?: string;
    step?: number; initial?: number; index?: number; color?: string; modelColor?: string;
    describe?(index: number, value: number): string; onChange?(state: Prediction): void;
  }): {
    el: SVGSVGElement; snapshot(): Prediction; select(index: number): void;
    commit(): void; reveal(samples?: number[]): void; revise(): void; reset(): void; still(): void; destroy(): void;
  };
}
