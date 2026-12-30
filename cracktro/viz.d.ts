/// <reference path="./runtime.d.ts" />
export default CracktroViz;
declare global {
/** Data shared by the optional visualization engines, in SVG viewBox units. */
namespace CracktroViz {
  type Point = [number, number];
  interface Size { width?: number; height?: number }
  interface Style {
    id: string;
    label?: string;
    group?: string;
    fill?: string;
    stroke?: string;
    strokeWidth?: number;
    opacity?: number;
    fillOpacity?: number;
    strokeOpacity?: number;
    /** SVG `stroke-dasharray` numbers, e.g. "4 2". */
    dash?: string;
    lineCap?: "butt" | "round" | "square";
    lineJoin?: "miter" | "round" | "bevel";
    /** Space-separated class names for slide CSS. */
    className?: string;
    /** Fraction [start, end] of the step into this scene during which the mark moves; default [0, 1]. */
    window?: [number, number];
    /** Pose a mark grows from when it enters on the step into this scene; default is a fade-in. */
    enter?: Partial<{
      x: number; y: number; r: number; width: number; height: number; x1: number; y1: number; x2: number; y2: number;
      points: Point[]; rx: number; rotate: number; fill: string; stroke: string; strokeWidth: number; fontSize: number;
      opacity: number; fillOpacity: number; strokeOpacity: number;
    }>;
    /** Different topology keys fade through a change of representation. */
    topology?: string;
  }
  type Mark = Style & (
    | { kind: "circle"; x: number; y: number; r: number; angles?: [number]; via?: Point[] }
    | { kind: "rect"; x: number; y: number; width: number; height: number; rx?: number; via?: Point[] }
    | { kind: "line"; x1: number; y1: number; x2: number; y2: number }
    | { kind: "polyline" | "polygon"; points: Point[]; pointIds?: string[]; angles?: number[] }
    | { kind: "text"; x: number; y: number; text: string; anchor?: "start" | "middle" | "end"; fontSize?: number;
        fontWeight?: number | "normal" | "bold"; fontFamily?: string; /** Degrees about x,y. */ rotate?: number;
        /** Count between numeric texts with the same prefix and suffix instead of switching at the midpoint. */ count?: boolean;
        angles?: [number]; via?: Point[] }
  );
  interface Scene {
    width: number;
    height: number;
    summary: string;
    marks: Mark[];
    /** Destination poses for marks of the previous scene that leave on the step into this one. */
    exits?: Mark[];
  }
  /** Optional engine declarations augment this registry with their own typed layout. */
  interface Engines {}
  interface Transforms {}
  interface WorkerOptions { signal?: AbortSignal }
  type Operation<K extends keyof Transforms, M extends keyof Transforms[K]> =
    Extract<Transforms[K][M], (...args: never[]) => unknown>;
  type Engine = keyof Engines;
  type Config<K extends Engine> = Parameters<Engines[K]["layout"]>[0];
  type Result<K extends Engine> = ReturnType<Engines[K]["layout"]>;
  const engines: readonly string[];
  type Source = { [K in Engine]: { engine: K; states: readonly Config<K>[] } }[Engine] | { scenes: readonly Scene[] };
  type Output = Source & { host: HTMLElement; progress?: `--${string}` };
  interface View {
    enter(direction: number): void | Promise<void>;
    resume(): void | Promise<void>;
    tick(time: number, frame: CracktroDeck.SlideFrame): void;
    remaining(): number;
    still(): Promise<void>;
    leave(): void;
  }
  function size(config: Size): Required<Size>;
  function id(...parts: (string | number)[]): string;
  function finite(value: number, name: string): number;
  function integer(value: number, name: string, min: number, max: number): number;
  function validate<T extends Scene>(scene: T): T;
  function interpolate(from: Scene, to: Scene, progress: number): Scene;
  type Selector = string | { id: string; group?: never } | { group: string; id?: never };
  interface EmphasisOptions {
    activeOpacity?: number;
    mutedOpacity?: number;
    stroke?: string;
    strokeWidth?: number;
    preserve?: readonly string[];
  }
  interface MilestoneOptions {
    maxStates?: number;
    kindKey?: string;
    objectiveKey?: string;
    goal?: "min" | "max";
    minImprovement?: number;
  }
  interface MilestoneResult<T> {
    states: T[];
    indices: number[];
    kinds: string[];
    totalSteps: number;
  }
  function hitTest(scene: Scene, x: number, y: number, tolerance?: number): Mark | undefined;
  function select(scene: Scene, key: Selector): Mark[];
  function emphasize(scene: Scene, selection: Selector | readonly Selector[], options?: EmphasisOptions): Scene;
  function stageTransition(from: Scene, to: Scene, options?: { summary?: string }): [Scene, Scene, Scene];
  function milestones<T>(trace: readonly T[], options?: MilestoneOptions): MilestoneResult<T>;
  function svg(scene: Scene): SVGSVGElement;
  function compute<K extends Engine>(engine: K, config: Config<K>, options?: WorkerOptions): Promise<Result<K>>;
  function transform<K extends keyof Transforms, M extends keyof Transforms[K]>(engine: K, method: M,
    args: Readonly<Parameters<Operation<K, M>>>, options?: WorkerOptions): Promise<ReturnType<Operation<K, M>>>;
  function mount(host: HTMLElement | SVGElement, source: Source & { progress?: `--${string}` }): View;
  function update(host: HTMLElement | SVGElement, states: readonly Config<Engine>[] | readonly Scene[]): Promise<void>;
  function story(options: CracktroDeck.StepperOptions & {
    host: HTMLElement; scenes: readonly Scene[]; duration?: number;
  }): CracktroDeck.Stepper & { graph: CracktroDeck.SlideGraph };
  function story<K extends Engine>(engine: K, options: CracktroDeck.StepperOptions & {
    host: HTMLElement; states: readonly Config<K>[]; duration?: number;
  }): CracktroDeck.Stepper & { graph: CracktroDeck.SlideGraph };
}
interface Window { CracktroViz?: typeof CracktroViz }
}
