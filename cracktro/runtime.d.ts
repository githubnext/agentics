/// <reference path="./viz.d.ts" />
/// <reference path="./sketch.d.ts" />
/// <reference path="./cracktrocad.d.ts" />
/** Public API of the classic-script cracktro runtime. */
interface Window {
  CracktroIconRegistry?: (paths: Record<string, string[]>, grids: Record<string, number>) => CracktroDeck.IconRegistry;
  CracktroDiagram: typeof CracktroDiagram;
  CracktroLocalization?: {
    mountLocalization(options: { source: unknown; root: HTMLElement; storageKey: string; picker: boolean;
      renderLetters?(text: string): HTMLElement; onLanguage?(locale: string, translate: (text: string) => string): void }): Promise<CracktroDeck.LocalizationController>;
    correctPositions(boxes: { id: string; x: number; y: number; width: number; height: number }[], width: number, height: number, gap?: number):
      { boxes: { id: string; x: number; y: number; width: number; height: number }[]; overflow: string[] };
  };
  CracktroReading?: CracktroDeck.ReadingIndex;
  CracktroSpatial?: {
    create(options: {
      slides: CracktroDeck.Slide[]; width: number; height: number; stage: HTMLElement; toolbar: HTMLElement;
      reading?: CracktroDeck.ReadingIndex; spatial?: CracktroDeck.SpatialConfig;
      theme(group: string): CracktroDeck.Theme;
      previewElement(index: number, pixels?: number): HTMLElement;
      thumbnailFor(index: number, pixels: number): HTMLElement | undefined;
      releasePreview(index: number): void;
      disposePreview(el: HTMLElement): void;
      heading(slide: CracktroDeck.Slide): string;
      locked(slide: CracktroDeck.Slide): boolean;
      select(index: number): void;
    }): CracktroDeck.SpatialBook;
  };
  CracktroOntology?: (options: {
    el: HTMLElement;
    id: string;
    graph: CracktroDeck.Ontology;
    selected(): string;
    inSlide(): boolean;
    onSelect(id: string): void;
    links(node: CracktroDeck.Concept): CracktroDeck.Child[];
  }) => CracktroDeck.EngineHooks & { selectConcept(id: string): void };
  CracktroCheckpoint?: {
    mount(options: {
      el: HTMLElement;
      title: string;
      graph: CracktroDeck.Ontology;
      plan: CracktroDeck.CheckpointPlan;
      seed: number;
      links(node: CracktroDeck.Concept): CracktroDeck.Child[];
    }): CracktroDeck.EngineHooks;
    mountRoom(options: {
      el: HTMLElement;
      id: string;
      title: string;
      graph: CracktroDeck.Ontology;
      plan: CracktroDeck.CheckpointPlan;
      seed: number;
      services: Pick<CracktroDeck.Services, "h" | "s" | "sound">;
      isLive(): boolean;
    }): CracktroDeck.EngineHooks;
  };
  CracktroRoom?: { status(): "off" | "locked" | "connecting" | "live" | "offline" | "denied" };
  cracktroDispose?: (reason: "leave") => void;
}

/** Optional diagram.js player; create scenes at authoring time with diagram/index.mjs. */
declare namespace CracktroDiagram {
  interface Pose {
    page: number;
    label?: string;
    stop?: number;
    camera?: [number, number, number, number];
    fractions?: number[];
    beam?: string[];
    cursor?: number;
    limit: number;
    hidden: string[];
    focus: string[];
    hot: string[];
    dim: string[];
    trace: string[];
  }
  interface Mark {
    id?: string;
    kind: string;
    role?: string;
    label?: string;
    evidence?: string | CracktroDeck.Evidence;
    url?: string;
    bind?: Partial<Record<"opacity" | "emphasis" | "trace" | "beam", `--${string}`>>;
    source?: unknown;
    box?: { x: number; y: number; w: number; h: number };
  }
  interface Scene {
    format: "cracktro-technical";
    version: 1;
    family: "architecture" | "workflow" | "dataFlow" | "lifecycle" | "tree" | "sequence" | "timeline" | "waterfall";
    title: string;
    evidence?: Record<string, CracktroDeck.Evidence>;
    description?: string;
    bind?: Partial<Record<"layout" | "progress" | "cursor", `--${string}`>>;
    pages: { frame: { w: number; h: number }; marks: Mark[] }[];
    order: string[];
    poses: Pose[];
  }
  interface Player {
    el: SVGSVGElement;
    hooks: Pick<CracktroDeck.Slide, "enter" | "leave" | "onNext" | "onPrev" | "steps" | "stepNav" | "still" | "describe"> & { graph?: CracktroDeck.SlideGraph };
    seek(index: number, progress?: number): void;
    sample(frame: CracktroDeck.SlideFrame): void;
    cancel(): void;
    cursorAt(time: number): void;
    exportSvg(): string;
    follow(explorer: { state: { t: number }; on(event: "frame", sync: (frame: { t: number }) => void): () => void }): () => void;
  }
  function create(scene: Scene | Scene[], options?: {
    skin?: "light" | "dark";
    decorate?(group: SVGGElement, mark: Mark): void;
    onStep?(scene: Scene, pose: Pose, index: number): void;
  }): Player;
  function explorerView(id: string, scene: Scene): { id: string; kind: "view"; label: string };
  type Output = { host: HTMLElement; scene: Scene | Scene[]; skin?: "light" | "dark" } | { host: SVGSVGElement };
  function mount(host: Element, description: { scene?: Scene | Scene[]; skin?: "light" | "dark" }):
    Required<Pick<CracktroDeck.Slide, "enter" | "leave" | "tick" | "remaining" | "still">>;
}

interface WindowEventMap {
  "cracktro:stage-visibility": CustomEvent<CracktroDeck.StageVisibility>;
  "cracktro:frame-command": CustomEvent<{ source: "cracktro"; command: CracktroDeck.InteractiveFrameCommand }>;
}

declare namespace CracktroDeck {
  /** Local images.js manifest. Only the manifest owns the file, alt text and provenance. */
  interface ImageAsset {
    id: string;
    path: string;
    source: "generated" | "ai-edited" | "authentic";
    width: number;
    height: number;
    alt: string;
  }
  type ImageRect = readonly [x: number, y: number, width: number, height: number];
  interface ImageOptions {
    /** Stage pixels. A missing edge follows the crop aspect; omit both for native size. */
    width?: number;
    height?: number;
    /** Default cover. Contain centers the entire crop without stretching it. */
    fit?: "cover" | "contain";
    /** Normalized source point to center where possible. Defaults to the crop center. */
    focal?: readonly [x: number, y: number];
    /** Normalized source rectangle to frame. Defaults to the whole image. */
    crop?: ImageRect;
    /** Normalized source region that must survive framing. */
    safe?: ImageRect;
    /** AI scenery only. Static foregrounds in stage pixels share the scene's disclosure. */
    layers?: readonly (Omit<ImageOptions, "layers"> & { id: string; x: number; y: number; width: number; height: number })[];
  }
  type Child = Node | string | number | null | undefined | Child[];
  type ElementAttrs = Record<string, any> & { innerHTML?: ""; outerHTML?: "" };

  type ReadingBlock =
    | { type: "text"; text: string }
    /** Code may specify a Monarch language or carry ANSI SGR colours. */
    | { type: "code"; text: string; language?: string }
    | { type: "table"; caption: string; columns: string[]; rows: (string | number)[][] };
  interface ReadingSlide {
    summary?: string;
    blocks?: ReadingBlock[];
    learning?: Learning;
  }
  interface MetricValue {
    value: number;
    /** Display suffix only: 12.5 with unit "%" means 12.5%. */
    unit?: string;
    digits?: number;
  }
  interface Measurements {
    format(metric: MetricValue): string;
    create(config: {
      kind: "measured" | "illustrative";
      snapshot?: string;
      window?: string;
      metrics: (MetricValue & { label: string })[];
      evidence?: Evidence;
    }): {
      label: string;
      rows: [string, string][];
      reading: ReadingSlide;
      evidenceButton(): HTMLButtonElement | null;
    };
  }
  interface Learning {
    kind?: "information" | "demonstration" | "quiz" | "exercise" | "simulation" | "discussion" | "classroom-activity" | "reflection";
    requirement?: "optional" | "recommended" | "required";
    completion?: "viewed" | "acknowledged" | "attempted" | "passed" | "facilitator-approved";
    teaches?: string[];
    assesses?: string[];
    requires?: string[];
  }
  interface LearnerState {
    visited: string[];
    completed: string[];
    competencies: string[];
  }
  interface LearningApi {
    state(): LearnerState;
    complete(id: string, outcome: NonNullable<Learning["completion"]>): void;
    demonstrate(competency: string): void;
    activities(competency?: string): { id: string; learning: Learning; missing: string[]; ready: boolean }[];
  }
  /** One published use of a bundled CSL-JSON record. Step numbers start at one. */
  interface Citation {
    ref: string;
    role: string;
    note?: string;
    locator?: string;
    claim?: string;
    step?: number;
    element?: string;
    evidence?: string;
    measurement?: string;
    /** Authentic local asset ID for the original PDF chart shown by Show evidence. */
    chart?: string;
    /** Historical: ref names an authentic image asset; element can name a second trigger button. */
    display?: "inline" | "footer" | "historical";
    record: {
      title: string;
      author?: { literal?: string; given?: string; family?: string }[];
      editor?: { literal?: string; given?: string; family?: string }[];
      issued?: { "date-parts"?: (number | string)[][]; literal?: string; raw?: string };
      accessed?: { "date-parts"?: number[][] };
      DOI?: string;
      URL?: string;
      publisher?: string;
      "container-title"?: string;
      [field: string]: unknown;
    };
  }
  interface SearchEntry { title: string; body: string; notes: string }
  /** `steps[k - 1]` describes in-slide step k (slides.md `#### Steps`), announced when the step settles. */
  type ReadingIndex = Record<string, ReadingSlide & {
    heading: string; needsDetail?: boolean; captions?: string[]; steps?: string[];
    search?: SearchEntry;
    preview?: {
      motif: "burst" | "split" | "path" | "code" | "orbit" | "branch" | "wave";
      headline?: string; caption?: string;
      establishing?: boolean; interactive?: boolean; dense?: boolean;
      /** Generated deck-relative preview candidates, ordered by increasing pixel width. */
      thumbnail?: { src: string; width: number }[];
    };
    bibliography?: Citation[];
    /** Generated BibTeX entries keyed by the slide's cited reference IDs. */
    bibliographyBibtex?: Record<string, string>;
    /** Populate the slide's [data-bibliography-index] with the cited works and slide backlinks. */
    bibliographyIndex?: boolean;
  }>;
  interface StageVisibility { source: "cracktro"; visible: boolean }
  interface InteractiveFrameOptions { src: string; title: string; label?: string }
  type InteractiveFrameCommand = "next-step" | "previous-step";
  interface InteractiveFrame {
    enter(): void;
    leave(): void;
    /** Send a command to the loaded child while the stage is visible. Returns true if the child consumed it with preventDefault(). Commands are not queued. */
    send(command: InteractiveFrameCommand): boolean;
  }

  /** A presentation gate, not access control. When both fields are set, both must be satisfied. */
  type SlideLock = { tour?: string; notBefore?: string; afterSlides?: readonly string[] } &
    ({ tour: string } | { notBefore: string } | { afterSlides: readonly string[] });

  interface LiveSlideData {
    /** Fixed ID registered on the local preview server. */
    query: string;
    /** Validate the query-specific data before synchronously redrawing the existing stage DOM. */
    render(data: unknown, asOf: string): void;
    /** Restore the bundled rendering when the stage is left or exported. */
    reset(): void;
  }

  interface Concept {
    id: string;
    label: string;
    type: string;
    domain?: string;
    topic?: string;
    summary?: string;
    slides: string[];
    refs: string[];
  }
  interface Ontology {
    nodes: Concept[];
    edges: { source: string; target: string; label: string }[];
  }
  /** The deck-wide review pool: relationship indices, concepts with summaries, and all public concept IDs for answer choices. */
  interface CheckpointPlan {
    edges: number[];
    concepts: string[];
    known: string[];
  }
  type LazyEngineId = "graph" | "ontology" | "checkpoint" | "checkpoint-room" | "kinetic" | "repotown" | "uas" | "3d" | "cad" | "shader";
  type EngineHooks = Pick<Slide, "enter" | "leave" | "steps" | "onNext" | "onPrev" | "describe" | "remaining" | "still">;
  interface LazyEngineOptions {
    el: HTMLElement;
    wait: HTMLElement;
    steps: number;
    prewarm?: "load" | "mount";
    /** Mount synchronously once the engine is available. The base is the runtime directory. */
    mount(base: string): EngineHooks & { prefetch?(): void | Promise<unknown> };
    error(message: string): string;
  }
  interface AmbientRecipe {
    type: "breathe" | "hover" | "sway" | "drift" | "pulse" | "vibrate" | "rock" | "orbit" | "glance" | "shimmer";
    axis?: "x" | "y" | "z";
    amplitude?: number; frequency?: number; period?: number; phase?: number; bias?: number;
    seed?: number; variation?: number; sync?: string; weight?: number;
    min?: number; max?: number; duration?: number; attack?: number;
    intensity?: "off" | "subtle" | "normal" | "expressive";
    bind?: { intensity?: `--${string}`; weight?: `--${string}` };
  }
  type AmbientPart = AmbientRecipe["type"] | AmbientRecipe;
  type AmbientMotion = AmbientPart | AmbientPart[];
  interface AmbientLayer extends Pick<AmbientRecipe, "seed" | "variation" | "intensity"> {
    targets?: Record<string, AmbientMotion>;
    default?: AmbientMotion;
  }
  type AmbientPose = Readonly<Record<"x" | "y" | "z" | "rx" | "ry" | "rz" | "scale" | "opacity" |
    "intensity" | "strength" | "seed" | "phase" | "variation", number>>;
  interface GraphInspection {
    visit: number;
    revision?: number;
    observationRevision?: number;
    signals?: SlideFrame["values"];
    dependencies?: Record<string, string[]>;
    operators?: ({ id: string } & Pick<import("./protocol.js").GraphNode, "op" | "inputs" | "bind" | "context">)[];
    time?: number;
    domains?: string[];
    outputs?: string[];
    clocks?: SlideFrame["domains"];
    pending?: boolean;
    pendingObservations?: string[];
    paused?: boolean;
    failure?: string;
    workerUs?: number;
    rendererUs?: number;
  }
  interface SlideFrame {
    readonly visit: number;
    readonly revision: number;
    readonly observationRevision: number;
    readonly inputs?: Readonly<Record<`--${string}`, number>>;
    readonly domains: Readonly<Record<"step" | "stepTime" | "direction" | "deck" | "audio" | "playing" | "effects", number>>;
    /** Time of the latest applied worker sample in slide-local seconds. */
    readonly t: number;
    readonly beat?: number;
    readonly row?: number;
    /** Animated custom properties on the slide host. */
    readonly values: Readonly<Record<`--${string}`, number>>;
    /** Animated properties by mounted node ID; node zero is the slide host. */
    readonly nodes: Readonly<Record<number, SlideFrame["values"]>>;
    readonly ambientTime?: number;
    readonly ambient?: Readonly<Record<string, AmbientPose>>;
  }
  type GraphSignal = number | string |
    { duration: number; delay?: number; bezier?: [number, number, number, number] } |
    { from: `${string}.${string}`; input?: [number, number] } |
    { recording: { ms: number; value: number }[] } |
    { source: "input"; key: `--${string}` } |
    { source: "narrative" | "ambient" | "deck" | "step" | "stepTime" | "direction" | "audio" | "playing" } |
    { op: string; args: (string | number)[] };
  interface SlideGraph extends Partial<Omit<import("./protocol.js").GraphDoc, "signals">> {
    version?: 2;
    signals?: Record<string, GraphSignal>;
    inputs?(sample?: { t: number; capture: boolean; reduced: boolean }): Record<`--${string}`, number>;
    render?(frame: SlideFrame): void;
    root?: string;
    tracks?: import("./protocol.js").TrackDoc;
    context?: Record<`--${string}`, string | number>;
    cycleMs?: number;
    ambient?: AmbientLayer | AmbientRecipe["type"];
    sim?: Sim.AttachSpec;
    shader?: string | (Parameters<API["shader"]>[1] & { host?: HTMLElement; options?: Parameters<API["shader"]>[2] });
    diagram?: CracktroDiagram.Output | CracktroDiagram.Output[];
    sketch?: CracktroSketch.Output | CracktroSketch.Output[];
    viz?: CracktroViz.Output | CracktroViz.Output[];
    scene3D?: { host?: HTMLElement; objects: object[]; ambient?: AmbientLayer; options?: Parameters<API["scene3D"]>[2]; [key: string]: unknown }
      | { host?: HTMLElement; cad: CracktroCAD.Spec; ambient?: never; options?: Parameters<API["scene3D"]>[2] };
    /** Add to the continuous deck music, or explicitly rest the score for this visit. */
    soundtrack?: SoundtrackLayers | false;
  }
  interface Slide {
    group: string;
    el: HTMLElement & { _lt?: ReturnType<typeof setTimeout> };
    /** Stable `#id` link; defaults to a slug of the heading (set it to keep a link after renaming). */
    id?: string;
    /** Optional geometry only. The same slide, hooks and builds play in both layouts. */
    spatial?: SpatialPanel;
    /** Visit-scoped workers supplied by graph.sim or CracktroSim.attach. */
    sims?: Sim.Group;
    /** A number drives --progress from 0 to 1 in that many milliseconds. */
    graph?: number | SlideGraph;
    /** Show a lock card until all requirements are met: visit `afterSlides` by id, complete `tour`, and/or reach `notBefore` (YYYY-MM-DD, midnight UTC). Locked slides need a stable id. */
    lock?: SlideLock;
    notes?: string;
    /** Public, static equivalent for the reading view. Derive tables and text from the data used on stage. */
    reading?: ReadingSlide;
    /** Optional server snapshot. Does not delay navigation or run in reading view, presenter, embeds, or exports. */
    liveData?: LiveSlideData;
    experimental?: string;
    /**
     * A Show evidence button the runtime pins top right (below a badge).
     * @deprecated Attach evidence to the flow node that represents its source (`aw.agent`, a person or `aw.box` `evidence`), or place `evidence(cfg)` beside the claim. Still rendered; `create` warns.
     */
    evidence?: Evidence;
    key?: string;
    under?: string;
    /** Built-in techno bed level, 0..1 (tempo 128 → 146 BPM and layers); it rolls across slides until one without it. */
    techno?: number;
    /** May be called consecutively without leave when a peer reconnects or a lobby replays the entrance; keep entry idempotent. */
    enter?(direction: number): void;
    /** Called on the slide being left, before the next slide enters (also on restart); stop timers and simulators here. The window then fires `cracktro:slide` with `detail: { index, id, previous, previousId, total, exporting }` (`exporting` is true while a PDF, capture or video steps through the deck). */
    leave?(direction: number): void;
    tick?(time: number, frame?: SlideFrame): void;
    onNext?(): boolean | void;
    onPrev?(): boolean | void;
    onKey?(event: KeyboardEvent): boolean | void;
    /** In-slide steps for the toolbar indicator: `[done, total]`, the → presses the slide consumes from its start and how many have run. Keep `done < total` exactly while `onNext()` would return true; a slide without it shows no indicator. */
    steps?(): [number, number];
    /** Show previous/next step buttons in the dock, for content that keeps ←/→ once focused. */
    stepNav?: boolean;
    /** Text announced (polite live region) when in-slide step `step` of `total` settles; overrides slides.md Steps and the derived summary. Return nothing to fall back. */
    describe?(step: number, total: number, direction: number): string | void;
    /** Milliseconds a timed slide's autoplay still runs before its next step is due (0 when it rests); settlement, screenshot/video export and embeds wait for a finite positive value to finish, while a manual Next still skips ahead. */
    remaining?(): number;
    /** Shows a looping or clock-driven slide's finished frame for export; return a promise to wait for a worker snapshot. Tick is paused until leave. */
    still?(): void | Promise<void>;
    header?: boolean;
    /** Set by `definition(cfg)`: a dictionary entry slide, exempt from Story Rank. */
    definition?: boolean;
    parent?: Slide;
    kids?: Slide[];
    band?: number;
    step?: number;
    red?: boolean;
    /** Runtime-owned drawing layer and its shapes (ZoomIt-style ink), created on first use. */
    inkEl?: SVGSVGElement;
    ink?: SVGElement[];
  }

  interface Theme {
    base: number[];
    pal: string[];
    grid: number[];
    ang: number;
    /** Grid cell in px at the design size, at least 12. */
    cell: number;
    accent: string[];
    prog: number[];
    music?: string;
    red?: boolean;
    /** A light band: dark text and chrome on a pale canvas. Defaults to the deck's `scheme`; skins never change it. In light mode a band authored dark is shown light anyway (see `Config.lightThemes`). */
    light?: boolean;
    /** How the glow blobs meet the canvas: "lighter" adds light (dark canvases), "multiply" tints (light canvases). Default "lighter", or "multiply" under scheme "light". */
    blend?: "lighter" | "multiply";
    /** Background pattern drawn on the grid lattice; default "grid". */
    pattern?: "grid" | "lines" | "dots" | "cross" | "none";
    /** Multiplier for the drifting glow blobs' strength (0 hides them); default 1. */
    glow?: number;
    /** Multiplier for the glow blobs' drift speed (0 holds them still); default 1. */
    drift?: number;
    /** Keys no skin may override (skin.band, skin.light/dark and skin.bands[group] are applied beneath them); a fixed `base` also snaps the background instead of easing it. */
    fixed?: (keyof Theme)[];
    /** Red-wash stops [inner, mid, outer, shade?, edge?]: inner/mid/outer #rrggbb (else the default red wash is kept); shade and edge #rrggbb[aa], defaulting to mid and outer with alpha. */
    wash?: string[];
  }

  /** One @font-face rule; `src` is a URL, or raw CSS when it contains url(...) or local(...). */
  interface FontFace {
    family: string;
    src: string;
    weight?: string | number;
    stretch?: string;
    style?: string;
    range?: string;
    /** font-display; default "swap". */
    display?: string;
  }

  /** Deck typography: families and the width axis become :root tokens (--sans, --display, --mono, --wdth); the rest styles body. */
  interface Typography {
    /** Body family list (--sans). */
    sans?: string;
    /** Headings, letter titles and large figures (--display); defaults to var(--sans). */
    display?: string;
    /** Code and labels (--mono). */
    mono?: string;
    /** "wdth" variation axis value (--wdth). */
    width?: number | string;
    weight?: number | string;
    /** letter-spacing */
    tracking?: string;
    /** font-feature-settings */
    features?: string;
    /** font-size-adjust */
    adjust?: number | string;
    /** Appended to the deck's faces when a skin sets them. */
    faces?: FontFace[];
  }

  /** Sound style a skin passes to Sound.theme. */
  interface SoundStyle {
    /** Oscillator type for tone and pad voices. */
    wave?: OscillatorType;
    /** Oscillator type for bell partials. */
    bell?: OscillatorType;
    /** Detune multiplier (0 = pure). */
    detune?: number;
    /** Semitones added to pitched score parts and legacy band music. */
    transpose?: number;
    /** A legacy synth `music` key played on every band, or false to suppress music (not UI effects). */
    music?: string | false;
    /** Echo (delay feedback and wet) multiplier. */
    echo?: number;
    /** Master volume multiplier. */
    volume?: number;
    /** Button-click feedback volume multiplier (default 1, already subtle); 0 or false silences it. */
    ui?: number | false;
  }

  /** A data-only look (T, ?skin=<name>): theme overlays in order band < dark or light (by the band's own flag) < bands[group]; `light` itself never changes. In light mode a band authored dark takes its derived light theme, then `light`. A dual skin sets both `dark` and `light`; omit `light` to derive it. */
  interface Skin {
    title?: string;
    /** "light" forces light mode in any deck; "dark" forces dark mode in an auto deck without changing authored light bands. */
    scheme?: "dark" | "light";
    /** One line shown in the switch toast and the share dialog. */
    summary?: string;
    /** Author guidance for optional image generation, not a viewer setting. */
    imageStyle?: string;
    band?: Partial<Theme>;
    dark?: Partial<Theme>;
    light?: Partial<Theme>;
    bands?: Record<string, Partial<Theme>>;
    /** CSS custom properties set on <html>: chrome tokens --ui-accent, --ui-bg, --ui-line, --ui-fg, --ui-hi, --ui-dot, or any deck token. In light mode a dark deck's colours here are mirrored, unless the skin forces light. */
    tokens?: Record<string, string | number>;
    /** Tokens for light mode, over the (mirrored) `tokens`. */
    lightTokens?: Record<string, string | number>;
    type?: Typography;
    sound?: SoundStyle;
    /** First-paint loader overrides for this skin: --ld-bg, --ld-fg, --ld-muted, --ld-accent, --ld-track, --ld-font, --ld-size. */
    loader?: LoaderTokens;
    /** Stylesheet applied only while this skin is active, after the deck CSS (and its derived light rules), so it can restyle runtime parts such as band headers. Not mirrored for light mode or color vision: write it for the skin's own scheme. */
    css?: string;
  }

  /** The GitHub Universe title hero. Keep the heading to one or two lines above the artwork. */
  interface GitHubMonaOptions extends Pick<Slide, "group" | "id" | "notes" | "reading" | "under"> {
    title: string;
    kicker?: string;
  }

  interface GitHubSlideTemplates {
    /** A title slide with Mona gliding behind a tessellated banner. */
    mona(options: GitHubMonaOptions): Slide;
    /** A concept slide with Mona floating in at the left edge. Defaults to the center layout. */
    floatingMona(options: Omit<AwConceptOptions, "mascot">): Slide;
  }

  /** A window or device around a screenshot (`src` with `alt`) or any element (`content`); pass exactly one. */
  interface DraculaFrameOptions {
    /** editor and terminal show traffic lights and `title`; browser shows `url`; phone and laptop draw the device. Default browser. */
    kind?: "editor" | "terminal" | "browser" | "phone" | "laptop";
    /** Window title: the editor tab or terminal title. */
    title?: string;
    /** Browser address bar text (default `title`, then "localhost"). */
    url?: string;
    /** Screenshot URL, relative to the deck page. */
    src?: string;
    /** Required with `src`; "" marks a decorative image. */
    alt?: string;
    content?: Node;
    /** Accessible group name for the frame. */
    label?: string;
  }

  interface DraculaCodeTourStop {
    /** Absolute line numbers to light; [] focuses the whole file. */
    lines: number[];
    /** The explanation shown beside the code and announced when the stop settles. */
    note: string;
  }

  /** A stepped walk through one source file in an editor window: each → lights the next stop's lines and note. */
  interface DraculaCodeTourOptions extends Pick<Slide, "group" | "id" | "notes" | "reading" | "under"> {
    title: string;
    kicker?: string;
    /** Editor tab title, usually the file path. */
    file?: string;
    /** Source with optional ANSI SGR colours, as for `ansi`. */
    code: string | readonly string[];
    language?: string;
    /** Number of the first line (default 1). */
    first?: number;
    stops: DraculaCodeTourStop[];
  }

  /** A slide around one framed screenshot or element. `title` is the slide heading; `frameTitle` the window title. */
  interface DraculaDeviceOptions extends Pick<Slide, "group" | "id" | "notes" | "reading" | "under">, Omit<DraculaFrameOptions, "title" | "label"> {
    title: string;
    kicker?: string;
    caption?: string;
    frameTitle?: string;
  }

  interface DraculaSlideTemplates {
    /** A stepped code tour in a Dracula editor window. */
    codeTour(options: DraculaCodeTourOptions): Slide;
    /** A titled slide showing a screenshot in a window, phone or laptop frame. */
    device(options: DraculaDeviceOptions): Slide;
    /** The frame element alone, to place in your own slide. */
    frame(options?: DraculaFrameOptions): HTMLElement;
  }

  /** index.html #cracktro-loader CSS variables (--ld-*). */
  type LoaderTokens = Record<`--ld-${string}`, string>;

  interface Loader {
    /** Fade-out in ms after the first frame (default 400; 0 under reduced motion). */
    fade?: number;
    /** Minimum time in ms since navigation start that the loader stays up (default 0). */
    hold?: number;
    /** --ld-* overrides for every skin; a skin's `loader` overlays them. */
    tokens?: LoaderTokens;
  }

  interface Sound {
    readonly muted: boolean;
    toggle(): boolean;
    cut(): void;
    /** Built-in Berlin techno bed (CracktroDeck.synth): level 0..1 sets tempo and layers, 0 fades it out; silent while muted or under a skin with `music: false`. */
    techno(level: number): void;
    slide(direction: number, music: string | undefined, shift: number): void;
    touch(): void;
    step(direction: number): void;
    /** Optional: create or resume the audio context; kiosk mode calls it from the starting gesture while sound is on. */
    unlock?(): unknown;
    /** Optional: button-click feedback; create() calls it after a trusted click on a control that made no other sound. */
    ui?(kind?: SynthUiKind, opts?: SynthUiOptions): void;
    /** Optional: count of sounds requested so far; create() compares it around a click so feedback never doubles. */
    readonly played?: number;
    /** Optional: apply the active skin's sound style; called on load and on every skin change. */
    theme?(style: SoundStyle): void;
    /** Optional: the break timer's sounds; `tick(n, at)` schedules beat `n` `at` seconds ahead, `ring()` sounds at zero. */
    clock?: { tick?(n: number, at?: number): void; ring?(): void };
    /** Optional: a short chime; the break timer falls back to it when `clock.ring` is missing. */
    notify?(human?: boolean): void;
  }

  /** One declarative note for CracktroDeck.synth, `at` seconds after the sound starts. */
  interface SynthEvent {
    /** tone: two detuned oscillators through a closing filter; bell: four inharmonic partials; pad: a slow filtered chord; osc: one oscillator with an optional pitch slide; click: a short noise tick. */
    voice: "tone" | "bell" | "pad" | "osc" | "click";
    /** Seconds after the start; default 0. */
    at?: number;
    /** MIDI note number (69 = A4), or a list: together, or `every` seconds apart (a pad always plays a list as one chord). tone, bell and pad follow the band's `prog` shift and the skin's transpose. */
    note?: number | number[];
    /** Seconds between the notes of a list (an arpeggio); default 0. */
    every?: number;
    /** Length in seconds. */
    dur?: number;
    /** Peak gain, about 0.01 (quiet) to 0.2 (loud). */
    vol?: number;
    /** Oscillator type (a skin's `wave` overrides it for tone and pad). */
    type?: OscillatorType;
    /** tone and pad: lowpass cutoff in Hz. */
    cutoff?: number;
    /** tone: detune spread in cents. */
    detune?: number;
    /** osc and click: frequency in Hz (osc may use `note` instead). */
    hz?: number;
    /** osc: end frequency in Hz of a slide over `dur`, or `toNote` as a MIDI note. */
    to?: number;
    toNote?: number;
    /** osc: attack in seconds. */
    attack?: number;
    /** click: bandpass Q. */
    q?: number;
    /** Stereo position -1 (left) to 1 (right). */
    pan?: number;
    /** Skip the echo (the dry bus that outlives slide changes); for timers and alarms. */
    dry?: boolean;
  }

  /** A sound body: an event list, or a function scheduling voices at audio time `t` with the method's arguments. */
  type SynthBody = SynthEvent[] | ((t: number, ...args: any[]) => void);

  /** A named in-slide sound (`sfx.<name>(...args)`). */
  type SynthSound =
    | SynthBody
    | {
        events?: SynthEvent[];
        play?: (t: number, ...args: any[]) => void;
        /** Drop a call closer than this many seconds to the last one played (rapid demo events). */
        gap?: number;
        /** Play even after the 15-second in-slide cue window (break-timer and alarm sounds). */
        always?: boolean;
      };

  /**
   * Button feedback kinds: a press, or a toggle (aria-pressed, aria-checked, checkbox) turned on or off; and the
   * simulator controls' hardware voices (CracktroKnobs): a knob's detent click, a stepped selector's ratchet (`dial`),
   * a fader's sliding rub, a band thumb's slide, a toggle switch's snap, a push button's clack and an end stop's thud.
   */
  type SynthUiKind = "step" | "slide" | "press" | "on" | "off" | "knob" | "dial" | "fader" | "band" | "switch" | "button" | "stop";
  /** What moved: `dir` ±1 (up or down), `f` the new position as a fraction of the range, `on` a switch's new state. */
  interface SynthUiOptions { dir?: number; f?: number; on?: boolean }

  /** Linear mapping from an applied pose, graph value or accepted observation. */
  interface SoundtrackBinding {
    source?: `--${string}` | "t" | "ambientTime";
    ambient?: string;
    component?: keyof AmbientPose;
    input?: [number, number];
    range: [number, number];
    /** Time constant, seconds. */
    smooth?: number;
  }
  type SoundtrackCue = { step: number } | { beat: number } | { row: number } |
    { source: `--${string}`; above: number; hysteresis?: number; cooldown?: number };
  interface SoundtrackLayer {
    instrument: "chip" | "bass" | "kick" | "pad" | "air" | "drone" | "bloom" | "pluck" | "glass" | "bell" | "pulse" | "texture" | "mechanical" | "tambour";
    notes?: number[];
    /** A phrase, or alternatives from quiet to busy when bound to intensity. `tambour` reads degrees 1-5 as drum strokes. */
    motif?: string | string[];
    transpose?: number;
    gain?: number;
    cutoff?: number;
    pan?: number;
    everyBars?: number;
    beats?: number;
    /** Seconds a repeating part plays behind the grid, 0-.05: a second drummer. */
    delay?: number;
    /** Join the running deck grid instead of starting a repeating part at local entry. */
    sync?: "deck";
    probability?: number;
    cue?: SoundtrackCue;
    bind?: Partial<Record<"gain" | "cutoff" | "pan" | "intensity", SoundtrackBinding>>;
  }
  type SoundtrackLayers = Record<string, SoundtrackLayer>;
  interface Soundtrack {
    seed?: number;
    bpm?: number;
    key?: string;
    scale?: "major" | "minor" | "dorian" | "pentatonic";
    motifs?: Record<string, { degrees: (number | null)[] }>;
    /** The tune: repeating parts keep their phase across slides, bands and backtracking. */
    layers?: SoundtrackLayers;
    bands?: Record<string, SoundtrackLayers>;
    slides?: Record<string, SoundtrackLayers | false>;
  }

  /** Declaration for CracktroDeck.synth. */
  interface SynthDef {
    /** Replace the built-in game tune with a full score. False keeps the legacy effects-only synth. */
    soundtrack?: Soundtrack | false;
    /** Band music by name (Theme.music), played on each slide change after the whoosh. */
    music?: Record<string, SynthBody>;
    /** With music and soundtrack, keep the band synth's mute preference and feedback. Play band transitions only on visits without a score or explicit rest. */
    musicFallback?: boolean;
    /** In-slide sounds, each exposed as a method on the returned Sound. */
    sounds?: Record<string, SynthSound>;
    /** Set false on a standalone soundtrack to play on the first interaction and remember the viewer's mute choice. Omit or set true for page-only opt-in. For band music, defaults to false and is overridden by a saved choice. */
    muted?: boolean;
    /** localStorage key for the mute choice, keyed with the deck directory like every saved preference ("aw-mute@/repo/"); default "aw-mute". */
    storage?: string;
    /** Set false to drop the slide-change whoosh. */
    whoosh?: boolean;
    /** Action feedback per kind (event lists or `(t, kind, opts)` functions on the UI bus), or false for none. Scored decks use `step` and `slide` with `opts.dir` for navigation. */
    ui?: false | Partial<Record<SynthUiKind, SynthBody>>;
    /** Set false to drop the built-in break-timer sounds (`clock.tick`, a tick-tock every second, and `clock.ring`, a chime at zero); `extend` may replace them. */
    clock?: false;
    /** Extra or replacement methods (e.g. `clock`, or a custom `techno` bed) built from the voice kit. */
    extend?(kit: SynthKit, sound: Sound): Record<string, any>;
  }

  /** Voices and buses for synth functions; `ac`, `out`, `master` and `dry` are null until the first unmuted sound. */
  interface SynthKit {
    readonly ac: AudioContext | null;
    /** The current slide's bus (faded by every slide change). */
    readonly out: GainNode | null;
    /** Persistent bus into the echo and compressor. */
    readonly master: GainNode | null;
    /** Persistent echo-free bus. */
    readonly dry: GainNode | null;
    /** Button-feedback bus into `dry`, scaled by the skin's `ui` and `volume`. */
    readonly ui: GainNode | null;
    /** The active skin's sound style. */
    readonly style: SoundStyle;
    readonly muted: boolean;
    /** Create or resume the audio context; null without WebAudio. */
    init(): AudioContext | null;
    /** MIDI note to Hz. */
    hz(note: number): number;
    env(gain: GainNode, t: number, attack: number, peak: number, release: number): void;
    noise(): AudioBuffer;
    tone(note: number, t: number, opts?: { type?: OscillatorType; dur?: number; vol?: number; cutoff?: number; detune?: number; dest?: AudioNode }): void;
    bell(note: number, t: number, vol?: number, dur?: number, dest?: AudioNode): void;
    osc(type: OscillatorType, hz: number, t: number, dur: number, vol: number, opts?: { f1?: number; dest?: AudioNode; a?: number }): OscillatorNode;
    click(t: number, hz?: number, vol?: number, q?: number, dest?: AudioNode): void;
    pad(notes: number[], t: number, dur: number, vol?: number, type?: OscillatorType, cutoff?: number, dest?: AudioNode): void;
    /** A stereo panner into the slide bus. */
    pan(position: number): AudioNode;
    whoosh(t: number, direction: number): void;
    /** Run `fn(t)` now unless muted. */
    play(fn: (t: number) => void): void;
    /** Like play, but only within 15 seconds of the last slide change or step. */
    cue(fn: (t: number) => void): void;
    /** Schedule an event list at `t`. */
    schedule(events: SynthEvent[], t: number): void;
  }

  /** Monarch subset for listings: regex rules, includes, cases, groups and state transitions. Named attributes may hold word lists or regular expressions. */
  interface MonarchGrammar {
    tokenizer: Record<string, readonly unknown[]>;
    defaultToken?: string;
    ignoreCase?: boolean;
    tokenPostfix?: string;
    start?: string;
    unicode?: boolean;
    [attribute: string]: unknown;
  }
  interface AnsiOptions {
    /** Monaco language ID or a deck-registered grammar. Explicit ANSI escapes take precedence. */
    language?: string;
    /** Number the lines from this 1-based source line; omitted shows no numbers. */
    first?: number;
    /** Line numbers to highlight (each within the excerpt; numbered from `first`, or 1). */
    mark?: number[];
    /** Accessible name for the code block, e.g. the file name. */
    label?: string;
  }

  interface RevealOptions {
    /** Accessible name for the figure at each step (0..n), applied before onStep. */
    figure?: { el: Element; labels: readonly string[] };
    /** Called with the current step, total, and transition metadata after every change (construction, reset/enter, next, prev, still). */
    onStep?(step: number, total: number, meta: RevealStepMeta): void;
    /** Step announcements (`describe[step - 1]` or a callback) attached as `describe()` when provided. */
    describe?: readonly string[] | ((step: number, total: number, direction: number) => string | void);
    /** Extra class toggled alongside `cr-still` while `still()` holds the finished frame (e.g. `"still"`). */
    stillClass?: string;
  }

  interface StepperOptions extends Omit<RevealOptions, "figure"> {
    /** Optional slide or container element; mirrors `dataset.step` and toggles `cr-still` (plus `stillClass`) on `still()`. */
    el?: HTMLElement | null;
  }

  interface CompareSide {
    /** Unique within this comparison; exposed as `data-compare-id`. */
    id: string;
    /** Visible panel heading. */
    label: string;
    /** Visible panel content; the helper moves these nodes into its layout. */
    art: Child;
    /** Accessible description used while this side is focused. */
    summary: string;
  }

  interface CompareOptions extends Omit<StepperOptions, "el"> {
    /** Two to four always-visible sides, focused in order as the presenter steps. */
    sides: readonly CompareSide[];
    /** Descriptions for trailing deck-owned beats; these steps keep focus on the last side. */
    extra?: readonly string[];
    /** Side-by-side panels by default; column for wide diagrams. */
    layout?: "row" | "column";
  }

  interface RevealStepMeta {
    direction: 1 | -1;
    instant: boolean;
  }

  /** Opt-in per-step emphasis; no timers or navigation listeners. */
  interface Reveal {
    /** Reset to step 0 (default), or to the end for a negative direction. */
    reset(dir?: number): void;
    /** Same as reset; wire to the slide's enter hook. */
    enter(dir?: number): void;
    /** Jump to the final step with `cr-still` set so transitions/animations snap immediately for PDF/still capture. */
    still(): void;
    steps(): [number, number];
    onNext(): boolean;
    onPrev(): boolean;
    describe?(step: number, total: number, direction: number): string | void;
  }

  /** Step state machine for JS/SVG/canvas-driven stepped slides (`...stepper(n, { el, onStep })`). */
  interface Stepper extends Reveal {
    /** Current 0-based step index (`0..n`). */
    current(): number;
  }

  interface ConnectOptions {
    /** Edge-centre straight segments by default; curve uses a cubic Bezier. */
    shape?: "straight" | "curve";
    /** Number of visible connections, in pair order. Omit to show all. */
    step?: number;
  }

  interface Connections {
    /** Decorative, pointer-transparent SVG overlay; style with .cr-connect and .cr-connect-line. */
    readonly el: SVGSVGElement;
    /** Show the first n connections; retained across redraw, stop and start. */
    step(n: number): void;
    /** Re-measure after position-only layout changes or transforms. */
    redraw(): void;
    /** Resume observers and animation, and redraw (already started on creation). */
    start(): void;
    /** Pause animation and disconnect observers/listeners without removing the overlay. */
    stop(): void;
    /** Stop and remove the overlay. Idempotent; this handle cannot restart. */
    destroy(): void;
  }

  interface Services {
    h: API["h"];
    hbib: API["hbib"];
    s: API["s"];
    svgLabel: API["svgLabel"];
    rangeInput: API["rangeInput"];
    letters: API["letters"];
    resetIndex: API["resetIndex"];
    reveal: API["reveal"];
    registerWorker: API["registerWorker"];
    stepper: API["stepper"];
    kbd: API["kbd"];
    keys: API["keys"];
    head: API["head"];
    preview: API["preview"];
    card: API["card"];
    definition: API["definition"];
    acronym: API["acronym"];
    splitSlide: API["splitSlide"];
    snippet: API["snippet"];
    font: API["font"];
    compare: API["compare"];
    sound: Sound;
    current(): Slide | undefined;
    /** Opt-in connectors for flex/grid HTML cards; endpoints must be descendants of container. */
    connect(container: HTMLElement, pairs: readonly (readonly [HTMLElement, HTMLElement])[], options?: ConnectOptions): Connections;
  }

  /** A predefined filtered view of the deck (`#<slide-id>&tour=<name>`): whole bands by group plus single slides by id. */
  interface Tour {
    title?: string;
    /** One-line description shown under the title in the slide map. */
    summary?: string;
    bands?: string[];
    slides?: string[];
    /**
     * Fixes the agent engine while the deck is opened on this tour: `aw.pickEngine()` returns it whatever the
     * `engines` mode. Slides draw their engines once, so starting or leaving a tour whose engine differs reloads the deck.
     */
    engine?: Engine;
  }

  /** Per-slide services passed to `CracktroDeck.slide({ build })` in addition to deck-level `Services` and `config.kit`. */
  interface SlideServices extends Services {
    /** Deterministic slide-prefixed DOM/SVG `<defs>` ID (`cr-<slide-id>-<name>`). */
    uid(name?: string): string;
    /** Deterministic SVG paint/clip/marker reference (`url(#cr-<slide-id>-<name>)`). */
    url(name?: string): string;
  }

  /** One slide in its own file (deck/<id>.js), registered with `CracktroDeck.slide` before deck.js calls `create`. */
  interface SlideModule {
    /** Stable slide id; `build` may omit it, but a different id throws. */
    id: string;
    /** Local worker graph. Declare here or on the built slide, not both. */
    graph?: Slide["graph"];
    /** This slide's CSS, appended after `config.css`. */
    css?: string;
    /** Scope `css` selectors and `@keyframes` names to `[data-slide-scope="<id>"]` on the built slide element. */
    scope?: boolean;
    /** Builds the slide from the services, extended by `uid`/`url` and `config.kit`. */
    build(services: SlideServices & Record<string, any>): Slide;
  }

  /** What `LoadConfig.parse` receives besides the content. */
  interface LoadContext {
    /** Ids of the registered `CracktroDeck.slide` modules, in registration order. */
    modules: string[];
  }

  /** What `LoadConfig.parse` returns: slides (an array or a factory), a config fragment, or nothing. */
  type LoadResult = Config["slides"] | (Config & {
    /** Registered slide module ids to build, in this order. An id with no module, or one listed twice, throws; modules left out are dropped with a warning. */
    order?: string[];
  }) | null | undefined | void;

  /** `CracktroDeck.load` options: the content source and its parser, plus any `create` config. */
  interface LoadConfig extends Config {
    /** A URL, a list of URLs (fetched in parallel; parse gets the list), or a function returning the content. */
    content: string | string[] | (() => unknown);
    /** How fetched URLs are read: "text" (default), "json", "arrayBuffer" or "blob". Ignored when `content` is a function. */
    as?: "text" | "json" | "arrayBuffer" | "blob";
    /** Parses the content in whatever format the deck uses; may be async. Its fragment is merged over the rest of this config. */
    parse(content: any, context: LoadContext): LoadResult | Promise<LoadResult>;
  }

  interface ToolbarButton {
    /** Unique among registered toolbar buttons. */
    id: string;
    /** Accessible name and tooltip. */
    label: string;
    /** A `CracktroDeck.aw.icons` name or filled SVG paths on a 24-unit grid. */
    icon: string | readonly string[];
    /** Normal stage only (default), kiosk only, or both. */
    visibility?: "show" | "kiosk" | "both";
    /** "dock" (default) shows the button in the dock; "menu" lists it, labelled, in the More tools menu and in the kiosk dock while kiosk mode runs. */
    placement?: "dock" | "menu";
    /** Runs synchronously in the activating gesture, e.g. to open a deck-owned dialog. */
    onClick(context: { deck: Controller; button: HTMLButtonElement; mode: "show" | "kiosk" }): void;
  }

  type PresentationLayout = "grid" | "spatial";
  interface PresentationConfig {
    defaultLayout?: PresentationLayout;
    layouts?: readonly PresentationLayout[];
    allowLayoutSwitch?: boolean;
    /** Defer routed modules until preview or entry. Disable for builders with startup side effects. */
    preview?: boolean;
    /** Let the linked presenter also direct the audience window's framing. */
    syncLayout?: boolean;
    bands?: Record<string, { defaultLayout?: PresentationLayout }>;
  }
  interface SpatialPanel {
    /** Begin a new scene at this slide, without inserting a story stop. */
    breakBefore?: boolean;
    /** Position in scene coordinates, in multiples of the design width/height. */
    box?: readonly [x: number, y: number, scale: number];
    /** Normalized rectangles relative to the panel or another named anchor. */
    anchors?: Record<string, { rect: ImageRect; parent?: string }>;
    /** Step number (0 = entry) to "panel", "spread" or a named anchor. No new navigation stops. */
    beats?: Record<number, string>;
  }
  interface SpatialStyle {
    camera?: "cinematic" | "cut";
    /** Maximum frames across both halves of a scene (default 12). */
    panelsPerSpread?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
  }
  interface SpatialConfig extends SpatialStyle {
    recipe?: "graphic-novel";
    composition?: "automatic" | "authored";
    bands?: Record<string, SpatialStyle>;
    panels?: Record<string, SpatialPanel>;
  }
  interface LayoutProjection {
    show(id: string, step: number, overview: boolean, visible: (index: number) => boolean, immediate: boolean, browse: number): void;
    frame(now: number, reduced: boolean): void;
    busy(): boolean;
    clear(): void;
  }
  interface SpatialBook extends LayoutProjection {
    refit(): void;
    mapPages(): SpatialMapTile[][];
    arrangePages(pages: SpatialMapTile[][], width: number, height: number, aspect: number, gutter: number): SpatialMapPage[];
    first(id: string, visible: (index: number) => boolean): number;
    adjacent(id: string, direction: number, visible: (index: number) => boolean): number;
    beats(id: string): number[];
    exportPages(format: "spreads" | "camera", frames: { id: string; step: number; jpeg?: Uint8Array; title: string }[],
      out: HTMLCanvasElement, lib: NonNullable<Window["CracktroPdf"]>, run: { cancelled: boolean }):
      Promise<{ jpeg: Uint8Array; width: number; height: number; title: string }[]>;
  }

  interface SpatialMapBox { x: number; y: number; width: number; height: number }
  interface SpatialMapPage extends SpatialMapBox { tiles: SpatialMapBox[] }
  interface SpatialMapTile extends SpatialMapBox { index: number }

  interface Config {
    presentation?: PresentationConfig;
    spatial?: SpatialConfig;
    /** Auto-enabled by compiled localization resources. Use true for ./localization.json in an unbuilt preview. */
    localization?: boolean | { manifest?: string; picker?: boolean };
    /** Slides, or a factory receiving the services (extended by `kit`). Omit to build the `CracktroDeck.slide` modules in registration order. */
    slides?: Slide[] | ((services: Services & Record<string, any>) => Slide[]);
    /** Supply a default graph only for slides without one. Set graphFor.soundtrack = false
     * only if the callback never returns a soundtrack field, allowing lazy construction. */
    graphFor?: ((slide: Slide) => Slide["graph"]) & { soundtrack?: boolean };
    /** Seek paused slide animations from applied graph frames, supplying a continuous loop by default. */
    frameAnimations?: boolean;
    /** Deck-wide helpers and data merged into the services passed to slide builders. */
    kit?: (services: Services) => Record<string, any>;
    /**
     * The deck's colour scheme: "auto" (default; see below), "dark" (ignores prefers-color-scheme), "light" (forced light mode: bands start from a pale canvas, dark pattern,
     * multiplied glows and Primer light accents) or "auto" (the default: authored dark; light mode while the viewer prefers light, following changes live; the slide map's Light mode switch overrides it, remembered as aw-scheme until the system preference changes). Any other
     * value throws. In light mode every band is light: one authored dark takes `lightThemes[group]` over a derived light theme, and the deck's CSS colours,
     * inline colours and SVG colour attributes in its slides are mirrored automatically (rules the author scopes to `.light` and `light-dark()` values are
     * kept). `<html data-scheme>`, `controller.scheme()` and the window event `cracktro:scheme` report the mode.
     */
    scheme?: "dark" | "light" | "auto";
    themes?: Record<string, Partial<Theme>>;
    /** Light-mode overrides for bands authored dark, over the light theme derived from each band's dark one. */
    lightThemes?: Record<string, Partial<Theme>>;
    /** Band header slides: a [title, subtitle, id?] tuple or a {@link BandTemplate} the runtime renders as the band's title slide. */
    bands?: Record<string, [title: string, subtitle: string, id?: string] | BandTemplate>;
    solo?: Record<string, string>;
    prototypes?: Record<string, string>;
    tours?: Record<string, Tour>;
    /** Deck typography (see Typography); a skin's `type` overlays it. */
    type?: Typography;
    /** CSS custom properties set on <html> for every skin; a skin's `tokens` overlay them. Light mode mirrors a dark or auto deck's colours here. */
    tokens?: Record<string, string | number>;
    /** Tokens for light mode, over the (mirrored) `tokens`; a skin's `lightTokens` overlay them. */
    lightTokens?: Record<string, string | number>;
    /** Named looks cycled with T / Shift+T, linked with `skin=<name>` and remembered in localStorage (aw-skin, keyed with the deck directory). */
    skins?: Record<string, Skin>;
    /** Default skin name; defaults to the first in `skins`. */
    skin?: string;
    /** index.html's first-paint loader: false removes it at once; skin colours are saved in localStorage aw-loader. */
    loader?: false | Loader;
    last?: string | null;
    /** Defaults to synth() with continuous game music and action sounds. Explicit false disables audio, including local scores. */
    sound?: Sound | false;
    /** @deprecated The dock speaker button or M toggles an adaptive soundtrack; this legacy option is ignored. */
    scoreButton?: boolean;
    /** Milliseconds each slide stays up in kiosk mode (K) after its in-slide steps, which kiosk plays one every quarter interval; default 15000, minimum 1000. */
    kioskInterval?: number;
    /** Milliseconds between automatic in-slide steps: a slide left alone plays its next `onNext` step on its own (after any `remaining()` autoplay) until its last step, never changing slide; the first manual step or pointer press within the slide stops it until the slide is entered again. Default 10000, minimum 500; `0` or `false` turns it off. An `autostep=<ms>` URL parameter overrides it; under automation (`navigator.webdriver`) it is off unless that parameter is set. Kiosk and embed modes keep their own stepping. */
    autoStep?: number | false;
    /** How many times every slide animation loops per visit before holding its finished frame: infinite CSS and Web Animations in the current slide, and `aw.process` / `aw.race` cycles. A positive integer, or `Infinity` to loop forever; default 8. Any other value throws. Slide `tick` loops read it with `CracktroDeck.animationLoops()`. */
    animationLoops?: number;
    /** Closed captions (C, CC) in kiosk mode: `scripts` maps a slide id to two speakers' alternating lines, captioned as roll-up speech-to-text; slides without one read their heading and slides.md summary. */
    captions?: { scripts?: Record<string, string[]>; steps?: Record<string, string[]>; reading?: ReadingIndex };
    /** Recorded voice track (V) for kiosk mode: per slide id, [caption hash, duration s] of its file `<base><id>.webm` (base "voice/"); a file plays only while the FNV-1a hash of the slide's caption lines matches, else speech synthesis reads them. Generated by .github/skills/cracktro/tts/voice.mjs. */
    voice?: { version?: number; config?: string; base?: string; slides: Record<string, [hash: string, duration: number]> };
    /** Optional full-screen workflow wizard (wizard.js); adds a dock button and the W key. */
    wizard?: { title?: string; key?: string; open(o?: { sound?: Sound }): void; isOpen(): boolean; close?(): void };
    css?: string;
    width?: number;
    height?: number;
    /** Force desktop CSS layout in narrow panes: accessible width/height-px and orientation media queries use the configured design size. `?viewport=1920x1080` supplies an alternate media viewport, never alternate design coordinates. Also updates mobile viewport metadata. Defaults, JavaScript matchMedia and cross-origin stylesheets are otherwise unchanged. */
    forceDesktop?: boolean;
  }

  /**
   * A band's title slide, generated before the band's first slide: give the band's context and theme and the runtime
   * lays it out (part number, gradient title in the band's accents, section map and topic tiles), shrinking the title,
   * subtitle and question until they fit above the tiles. Unknown keys and wrong types throw in `create()`.
   */
  interface BandTemplate {
    /** The band's visible title; two or three short words read best. */
    title: string;
    /** One line naming the band's theme. */
    subtitle?: string;
    /** Header slide id; defaults to the title's heading slug. */
    id?: string;
    /** A short label shown after "Part NN / NN". */
    kicker?: string;
    /** The band's dramatic question, which its last slide answers. */
    question?: string;
    /** A `CracktroDeck.aw.icons` name, or SVG path strings on a 24 grid, drawn in the band's accent beside the kicker. */
    icon?: string | string[];
    /** Optional ordered [first main-line slide id, label] pairs that reveal the agenda one chapter at a time. */
    chapters?: readonly (readonly [start: string, label: string])[];
  }

  interface Row {
    group: string;
    items: Slide[];
    first: number;
    start: number;
    header?: Slide;
  }

  /** A slide's recorded voice clip against its caption lines: `synced` (hash matches), `stale` (captions changed since recording), `missing` (no clip), `unverified` (clip present but captions not loaded, e.g. a bare static server without the generated captions.js). */
  type VoiceStatus = "synced" | "stale" | "missing" | "unverified";

  /** One row of {@link Controller.list}, in navigation order. */
  interface SlideInfo {
    /** 0-based position; `go(index)` opens it. */
    index: number;
    /** Stable `#id` link. */
    id: string;
    /** The heading as one readable line. */
    heading: string;
    group: string;
    /** Id of the column head this example hangs under, or `null`. */
    parent: string | null;
    /** True for a generated band header. */
    header: boolean;
    /** True for a dictionary-style `definition(cfg)` slide, which Story Rank exempts. */
    definition: boolean;
    voice: VoiceStatus;
  }

  /** Deck-wide voice track check from {@link Controller.voiceSync}; each list holds slide ids. */
  interface VoiceReport {
    /** True when every slide is `synced` and the table has no orphans. */
    ok: boolean;
    /** Whether caption lines were loaded (`captions`); without them clips cannot be verified. */
    captions: boolean;
    /** Whether this browser can play the recorded track (WebM/Opus). */
    playable: boolean;
    synced: string[];
    stale: string[];
    missing: string[];
    unverified: string[];
    /** Voice table ids that match no slide (renamed or removed slides). */
    orphans: string[];
  }

  type ColorVision = "off" | "protan" | "deutan" | "tritan";

  interface MotionState {
    reduced: boolean;
    animationsOff: boolean;
    prefersReduced: boolean;
    source: "deck" | "system" | "none";
  }

  interface CaptureOptions {
    /** Image size in px; default the stage size. */
    width?: number;
    height?: number;
    /** Image MIME type for `canvas.toDataURL`, or false for text only (no pdf.js load). Default "image/png". */
    image?: string | false;
    /** Encoder quality for lossy types; default 0.9. */
    quality?: number;
  }

  interface Capture {
    id: string;
    index: number;
    /** How the frame is known final: the slide's `still()` drew it, no clock-driven drawing remains after its steps, or neither. */
    final: "still" | "steps" | "indeterminate";
    /** The slide element's visible text (`innerText`) at that frame. */
    text: string;
    /** Data URL of the painted frame (theme background, grid, red wash and slide), absent when indeterminate or `image` is false. */
    image?: string;
  }

  interface LocalizationLayoutReport {
    layout: string;
    boxes: { id: string; x: number; y: number; width: number; height: number }[];
    /** Boxes that cannot fit. Corrected positions are retained, never silently clipped or shrunk. */
    overflow: string[];
  }
  interface LocalizationController {
    /** Locale in which the deck's authored source strings are written. */
    readonly sourceLocale: string;
    /** Translate a reviewed source string (including named placeholders); unknown source text is unchanged. */
    translateSource(text: string): string;
    /** Read or select a manifest locale. Unknown locales throw. */
    language(locale?: string): string;
    languages(): string[];
    /** Select and persist the next manifest locale, wrapping at the end; shared by the toolbar control. */
    cycle(): string;
    /** Re-translate and measure managed groups without accumulating position offsets. */
    relayout(): LocalizationLayoutReport[];
  }
  interface Controller {
    /** Resolves after resources and fonts; null for an unlocalized deck. Rejects on invalid or failed resources. */
    localization: Promise<LocalizationController | null>;
    slides: Slide[];
    /** Snapshot a built slide's searchable text for offline publication, without entering it. */
    searchEntry(id: string): SearchEntry | undefined;
    rows: Row[];
    /** Local learner progress and competency-linked activities; it never gates presentation navigation. */
    learning: LearningApi;
    /** Every slide, band headers included, in navigation order, with its id, heading and voice status. */
    list(): SlideInfo[];
    /** Check the recorded voice track (`voice`) against the caption lines (`captions`) for every slide, without playing audio. */
    voiceSync(): VoiceReport;
    /**
     * Open a slide by stable id (a leading `#` is ignored) or 0-based index; out-of-range integer indexes clamp to the first or last slide.
     * An unknown id, `NaN`, a fractional index or any other type throws before navigation starts.
     * Plain navigation keeps the presenter's semantics: going to a later slide enters it at step 0, going back to an earlier slide enters it
     * at its final step (so `go(i + 1)` then `go(i)` lands on slide `i`'s last step), and going to the current slide does nothing.
     * Tooling that needs step 0 regardless of direction passes `restart: true`, which replays the forward initial entrance (also when already current).
     */
    go(target: string | number, options?: { restart?: boolean }): void;
    /** Next/previous spread in a spatial overview, otherwise next/previous slide without steps. */
    next(): void;
    prev(): void;
    band(direction: number): void;
    current(): number;
    /** Forward a keydown from a control that stops propagation. Never call from a slide's onKey. */
    handleKey(event: KeyboardEvent): void;
    /** Active stage projection. Reading view is independent. */
    layout(): PresentationLayout;
    /** Does not navigate, replay a build or recreate scenes. Waits for the lazy engine. */
    setLayout(layout: PresentationLayout): Promise<PresentationLayout>;
    /** Read or change the local display mode. Embeds and the presenter window always use the stage. */
    setView(mode?: "stage" | "reading"): "stage" | "reading";
    /** Current slide/step and whether finite transitions have finished. Infinite animation and slide clocks are not frozen. */
    state(): SettledState;
    /** Resolve after loader removal, fonts, current-slide images, finite positive remaining() and finite slide/navigation-chrome animations finish, then two quiet frames. Default timeout 10000ms; rejects on timeout. Also dispatched on window as `cracktro:settled`, with this state in CustomEvent.detail. */
    whenSettled(options?: { timeout?: number }): Promise<SettledState>;
    /** Page through a spatial overview, otherwise consume an in-slide step first, then move slides. Returns true only if a slide hook consumed the step. */
    step(direction?: number): boolean;
    /** Start a configured tour at its first slide, or show every slide again with `null`. */
    tour(name: string | null): void;
    tours(): string[];
    /** A configured tour's slide ids in deck order, without starting it (throws on an unknown or empty tour). */
    tourSlides(name: string): string[];
    /** Read the active skin, or switch to one (throws on an unknown name) and return it. */
    skin(name?: string): string;
    skins(): string[];
    /**
     * The colour mode in effect: "light" under scheme "light", a skin with scheme "light", or scheme "auto" while the viewer prefers (or picks) light and the skin does not force dark; else
     * "dark". Under scheme "auto", `scheme("light")` or `scheme("dark")` picks a mode like the slide map's switch and `scheme(null)` follows the system again;
     * other schemes ignore the argument. A color-vision enhancement forces dark in auto decks unless the skin forces light. Returns the mode now in effect.
     */
    scheme(mode?: "dark" | "light" | null): "dark" | "light";
    /** Read or select a remembered, luminance-preserving dark color-vision enhancement. Forces dark in auto decks; authored light bands and forced-light decks/skins are unchanged. Invalid names throw. */
    colorVision(family?: ColorVision): ColorVision;
    font: API["font"];
    /** Start (`true`), stop (`false`) or toggle kiosk mode; returns whether it is on. Fullscreen needs a user gesture, so a scripted start rotates in the window. */
    kiosk(on?: boolean): boolean;
    /** Start (`true`), stop (`false`) or toggle closed captioning (CC); starting it starts kiosk mode, stopping kiosk mode stops it. Returns whether it is on. */
    captions(on?: boolean): boolean;
    /** Start (`true`), stop (`false`) or toggle the voice (V): the recorded voice track (`voice`) or browser speech synthesis reads the caption lines aloud; starting it starts kiosk mode, stopping kiosk mode stops it. Always `false` where the browser can play neither. Returns whether it is on. */
    voice(on?: boolean): boolean;
    /** Turn the deck's sound on (`true`), off (`false`) or toggle it (M, the sound button); the choice is announced as the window event `cracktro:sound` (`detail.on`). Call it from a user gesture so the browser allows audio. Returns whether sound is on: always `false` in an embed, the presenter window or a deck without sound. */
    sound(on?: boolean): boolean;
    /** Read-only: whether the deck has sound here (`available`: not an embed, the presenter window or a deck without sound) and whether it is `on`. `score` is a plain-data copy of the built-in or authored soundtrack; `verify/soundtrack-slides.mjs --score` saves it for the grader. */
    inspectGraph(): GraphInspection | undefined;
    controlGraph(action: "pause" | "resume"): void;
    controlGraph(action: "seek", ms: number): void;
    soundState(): {
      available: boolean;
      on: boolean;
      score?: Record<string, unknown>;
      /** For a declared score: the current skin suppresses playback even when `on` is true. */
      scoreBlockedBySkin?: boolean;
      /** The same synth also declares legacy band music. Named slide sounds do not count. */
      scoreHasBandMusic?: boolean;
      /** Band music only plays on visits without a score or explicit rest. */
      scoreMusicFallback?: boolean;
    };
    /** Turn animations on (`true`), off (`false`) or toggle them (Q); the choice is remembered. Off applies the deck's reduced-motion rules and finishes CSS animations and transitions at once. Returns whether animations are on. */
    motion(on?: boolean): boolean;
    /** Read-only: why slide code sees reduced motion. `reduced` is what `reducedMotion()` returns; `animationsOff` is the deck's own setting (Q, a link's motion param, `motion()`); `prefersReduced` is the browser's `prefers-reduced-motion: reduce`; `source` names the cause ("deck" wins over "system"). */
    motionState(): MotionState;
    /** Brings one slide (id or index) to the frame a forward viewer ends on, the same way PDF export does: entered from its start, every step taken, timed autoplay run out on an advanced slide clock, a looping or clock-driven slide held at its `still()`, finite animations finished. Returns its visible text and, unless `image` is false, an image data URL; an `indeterminate` frame (a `tick()` without `still()`, or steps or autoplay that never run out) gets no image. The shown slide is restored after; rejects in the reading view or during an export or another capture. */
    capture(id: string | number, options?: CaptureOptions): Promise<Capture>;
    /** Loads engine/diagnose.js beside runtime.js and attaches it; open the deck with `?diagnose` for source locations and early errors. See diagnose.md. */
    diagnose(): Promise<Diagnostics>;
    /** The step descriptions announced so far (last 50), oldest first. */
    announcements(): StepAnnouncement[];
  }

  /** What one settled in-slide step changed, as announced through the polite live region (`cracktro:announce`). */
  interface StepAnnouncement {
    id: string;
    index: number;
    step: number;
    steps: number;
    direction: 1 | -1;
    /** slide: Slide.describe; authored: slides.md Steps; derived: the text the step made visible or removed; none. */
    source: "slide" | "authored" | "derived" | "none";
    text: string;
    /** The spoken sentence: "Step k of n. <text>". */
    announcement: string;
    shown: string[];
    hidden: string[];
  }

  interface DiagnosticError {
    kind: "resource" | "exception" | "rejection";
    message: string;
    source?: string;
    target?: string;
    url?: string;
    /** The element whose resource failed (non-enumerable). */
    readonly element?: Element;
  }

  type StepCapture = { index: number; steps: [number, number] | null; texts: Map<Element, string> } | null;

  /** Runtime internals handed to diagnose.js; not a public API. */
  interface DiagnoseBridge {
    controller: Controller;
    stage: HTMLElement;
    theme(): Theme;
    enabled: boolean;
    errors: DiagnosticError[];
    site(el: Element): string | null;
    moduleSource(id: string): string | null;
    stepOnly(): boolean;
    pin(t: number | null): void;
    clock(): number;
    busy(): boolean;
    stepCapture(): StepCapture;
    stepDescribe(before: StepCapture, direction?: number): StepAnnouncement;
  }

  /** engine/diagnose.js. Addresses: `slide`, `slide@step`, `slide@step.sub`, `slide@step+ms`. */
  interface Diagnostics {
    version: number;
    /** Whether the deck was opened with `?diagnose` (or `window.CRACKTRO_DIAGNOSE`): element source locations and errors from page start. */
    instrumented: boolean;
    /** The method names below, so a JSON-serialized result still lists them. */
    methods: string[];
    /** The next action: how to enable instrumentation when it is off, and how to call a method. */
    hint: string;
    list(): unknown[];
    timeline(slide: string): Promise<unknown>;
    seek(address: string): Promise<unknown>;
    snapshot(address?: string, options?: { all?: boolean; limit?: number; filter?: string }): Promise<unknown>;
    inspect(address: string | null, target: string): Promise<unknown>;
    explain(address: string | null, target: string): Promise<unknown>;
    diff(a: string, b: string): Promise<unknown>;
    scan(slide: string, options?: { samples?: number; maxSteps?: number }): Promise<unknown>;
    describe(slide: string, options?: { maxSteps?: number }): Promise<unknown>;
    /**
     * Repository city game state (repotown/repotown.js): every live city without a target; the cities on a slide address,
     * after seeking it; or one `RepoTown.query()` result, such as `{ what: "npcs" }` or `{ what: "entity", ref: "#12" }`.
     */
    city(target?: string | null, query?: { what?: string; city?: string; ref?: string; kind?: string; state?: string; script?: string; type?: string; match?: string; limit?: number }, advance?: { wall: number; game?: never } | { game: number; wall?: never }): Promise<unknown>;
    release(): Promise<void>;
    position(): unknown;
  }

  interface SettledState {
    index: number;
    id: string;
    /** `[done, total]`, or null for a slide without reported steps. */
    steps: [number, number] | null;
    /** Increments when navigation or an observed step starts changing. */
    revision: number;
    settled: boolean;
  }

  /** One sense of a {@link Definition}: the meaning, an optional register or domain label and an optional usage example. */
  interface DefinitionSense {
    text: string;
    /** Small uppercase label before the sense, e.g. `computing` or `informal`. */
    label?: string;
    /** A usage example, shown in italic quotes under the sense. */
    example?: string;
  }

  /** A dictionary entry slide for `definition(cfg)`. Declare `slide-type: definition` in its slides.md Visualization field. */
  interface Definition {
    /** The headword; it is the slide heading. */
    term: string;
    group: string;
    id?: string;
    notes?: string;
    under?: string;
    /** Small line above the headword (default `Definition`; empty string hides it). */
    kicker?: string;
    /** Pronunciation, e.g. `/ˈkræk.trəʊ/`. */
    pronunciation?: string;
    /** Part of speech, e.g. `noun`. */
    partOfSpeech?: string;
    /** At least one sense; several are numbered. */
    senses: (string | DefinitionSense)[];
    /** Etymology line. */
    origin?: string;
    /** Related terms, shown in small caps. */
    seeAlso?: string[];
    /** Reveal each sense after the first as one presenter step (default false: all senses at once). */
    reveal?: boolean;
  }

  /** Plain-text content for the inline `acronym(cfg)` definition. */
  interface Acronym {
    /** The letters as they appear on the slide, e.g. `CI`. */
    term: string;
    expansion: string;
    text: string;
  }

  /** A phone dialog for `phone(cfg)`: one user message in a full-screen phone (GitHub app chat), e.g. the prompt that started a workflow. */
  interface Phone {
    /** Bold title in the phone's navigation bar, e.g. a workflow or chat name. */
    title: string;
    /** Muted text after the title, e.g. `Copilot session`. */
    subtitle?: string;
    /** Monospace chip leading the message, e.g. a slash command. */
    chip?: string;
    /** The user message, shown verbatim (newlines kept) in a scrollable chat bubble. */
    message: string;
    /** An optional answer under the message: `avatar` (default `✦`), `name` (default `Copilot`) and `text`. */
    reply?: { name?: string; text: string; avatar?: string };
    /** Accessible name of the dialog and its chat region (default `Message`). */
    label?: string;
    /** Status bar clock (default `9:41`). */
    time?: string;
  }

  /** Pinned workflow source nested under a generated item ("Generated by"). */
  interface EvidenceSource {
    kind: "code" | "yaml" | "markdown";
    language?: string;
    /** Source path, e.g. `.github/workflows/example.md`. */
    file?: string;
    lines: string[];
    first: number;
    mark?: number[];
    /** One sentence on what the marked source lines make the workflow do. */
    note?: string;
    /** Code-view blob permalink at a full commit SHA (`?plain=1`) whose `#L<first>-L<last>` anchor matches the excerpt. */
    href: string;
  }

  /** A bundled excerpt for the Show evidence panel; `evidence(cfg)` validates it and returns the slide's trigger button. */
  interface Evidence {
    /** `code`, `yaml` and `markdown` link exact lines at a pinned commit. A generated item links the item itself; `diff` and `run` link bundled snapshots to their sources. */
    kind: EvidenceSource["kind"] | "issue" | "pull" | "comment" | "review" | "discussion" | "diff" | "run";
    /** Monaco language ID for file or snapshot excerpts. Generated items render as Markdown. */
    language?: string;
    /** The panel heading. */
    title: string;
    /** Source shown under the heading, e.g. `.github/workflows/example.md` or `Issue #123 body`. */
    file?: string;
    /** Bundled excerpt, one string per source line. Only the optional grammar is fetched. ANSI codes are ignored by refresh/evidence.mjs. */
    lines: string[];
    /** 1-based source line number of `lines[0]`. */
    first: number;
    /** Source line numbers to highlight (each within the excerpt). */
    mark?: number[];
    /** One sentence tying the highlighted lines to the slide's claim. */
    note?: string;
    /** HTTPS source link; a generated item's own URL, or for file excerpts a code-view blob permalink at a full commit SHA (`?plain=1`) whose `#L<first>-L<last>` anchor matches the excerpt. */
    href: string;
    /** Generated items only: the outcome the item led to, e.g. `Closed as completed`, `Merged`, `Resolved`, `Answered`. */
    outcome?: string;
    /** Generated items only: the workflow excerpt that produced the item. */
    source?: EvidenceSource;
  }

  /** An agentic engine with a mark in `CracktroDeck.aw` (gh-aw engine ids; `agy` is Antigravity). */
  type Engine = "codex" | "claude" | "copilot" | "pi" | "agy";
  interface IconOptions {
    size?: number;
    color?: string;
    mode?: "symbolic" | "branded" | "spatial";
    state?: "pending" | "running" | "success" | "failure" | "blocked" | "skipped";
    label?: string;
  }
  interface IconEntry {
    readonly id: string;
    readonly description: string;
    readonly asset: string;
    readonly keywords: readonly string[];
    readonly aliases: readonly string[];
    readonly fallback?: string | null;
  }
  interface IconRegistry {
    resolve(name: string): IconEntry | null;
    describe(name: string): IconEntry;
    list(namespace?: string): IconEntry[];
    search(query: string): IconEntry[];
    svg(name: string, options?: IconOptions): SVGSVGElement;
    draw(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, size: number, options?: IconOptions): void;
    paths(name: string): string[];
    notices(collections: string[]): string;
  }
  /** Legacy keys and selected namespaced identifiers. */
  type AwIconName =
    | `${string}.${string}`
    | "copilot" | "claude" | "codex" | "pi" | "agy"
    | "tag" | "comment" | "pr" | "issue" | "repo" | "discussion" | "tasklist"
    | "stopwatch" | "merge" | "person" | "calendar" | "key" | "lock" | "repoLocked"
    | "github" | "globe" | "package" | "xCircle" | "shieldCheck" | "file" | "star"
    | "branch" | "check";

  /** Engine brand colours: disc fill (`bg`), mark on the disc (`fg`), optional disc ring, bare mark on the dark canvas (`mark`). */
  interface Brand {
    bg: string;
    fg: string;
    ring?: string;
    mark?: string;
  }

  /** The only people a deck shows: the GitHub mascots Mona and Ducky and the RepoTown residents. */
  type Mascot = "mona" | "ducky" | "waypoint" | "tusk" | "pip" | "patch" | "beacon" | "howl";

  /** Common placement of an `aw` node, in the SVG's user units: `x`,`y` is the node centre; a pill extends right of it. */
  interface AwNode {
    /** Element id on the node group (`.fm-task` or `.fm-out`); slides light it with `.on` and `--c`. */
    id?: string;
    x: number;
    y: number;
    /** Extra classes on the node group. */
    cls?: string;
    /** Makes the node a button: click, Enter or Space opens the Show evidence panel, headed by a copy of the node, with this title and explanation of the concept. A halo lights on hover and focus. */
    tooltip?: AwTooltip;
    /** Attaches evidence to the node that represents it: click, Enter or Space opens the Show evidence panel for this excerpt (validated like `evidence(cfg)`). Use instead of `tooltip`, not with it. */
    evidence?: Evidence;
  }

  /** Author-written explanation a flow node opens in the Show evidence panel. Give `text`, `math` or both; backtick spans in text render as inline code. */
  interface AwTooltip {
    /** Panel heading and the node's accessible name (`About <title>`). */
    title: string;
    /** Body text; newlines and backtick-delimited inline code spans are kept. */
    text?: string;
    /** Formulas shown above the text as native MathML (see `math`); a function is called when the panel opens. */
    math?: Explain["math"];
  }

  /** One explanatory paragraph and its optional formula(s), in the order shown. */
  interface ExplainStep {
    /** Plain-language step; backtick-delimited variable names render as inline code. */
    text: string;
    /** One or more AsciiMath-style formulas rendered directly below this step. */
    math?: string | readonly string[];
  }

  /** The math behind a number, for `explain(cfg)`. */
  interface Explain {
    /** Panel heading and the button's accessible name (`Show the math: <title>`). */
    title: string;
    /** One AsciiMath-style formula per display line, or a function returning them when the panel opens. */
    math?: string | readonly string[] | (() => string | readonly string[]);
    /** Plain text under the formulas; backtick-delimited inline code spans are supported. */
    text?: string;
    /** Ordered explanation paragraphs with their formulas; a function is evaluated when the panel opens. */
    steps?: readonly ExplainStep[] | (() => readonly ExplainStep[]);
  }

  interface AwAgent extends AwNode {
    /** Pill width; omit for a bare disc. */
    w?: number;
    /** Plain text; defaults to the engine name. */
    label?: string;
    /** Default `copilot`. */
    engine?: Engine;
  }

  interface AwBadge {
    x: number;
    y: number;
    /** Disc radius (default 34). */
    r?: number;
    /** Disc colours (default `copilot`). */
    engine?: Engine;
    /** Mark (default the engine's own); any `icons` name. */
    icon?: string;
    /** Mark size (default `r + 4`). */
    size?: number;
    /** Mark offset below the centre (default 1 for the engine mark, else 0). */
    dy?: number;
    /** Mark fill (default the engine foreground for its mark, else `#f0f6fc`). */
    fill?: string;
  }

  interface AwPerson extends AwNode {
    /** Pill width (default 200); 0 for a bare avatar. */
    w?: number;
    /** Plain text; defaults to the role (Developer, Maintainer, Community). */
    label?: string;
    /** `developer` and `maintainer`: mona, blue ring; `community`: ducky, green ring. */
    role?: "developer" | "maintainer" | "community";
    /** Overrides the role's mascot; throws on anything else. */
    avatar?: Mascot;
    /** Id of a circular clipPath in the same SVG (see `avatarClip`); omitted, the node embeds its own. */
    clip?: string;
  }

  /** A swimlane title: `[x0, x1, title]` (text centred between x0 and x1). */
  type AwLane = readonly [x0: number, x1: number, title: string];

  /** A flow edge: `[id, d, class, label, lx, ly, anchor?, labelClass?]`; label text, a list of lines, or null for none. */
  type AwEdge = readonly [id: string, d: string, cls: string, label?: string | readonly string[] | null, lx?: number, ly?: number, anchor?: "start" | "middle" | "end", labelClass?: string];

  interface AwEdgeOptions {
    /** Arrowhead prefix (see `arrows`): classes starting with `p` end in `<prefix>P`, others in `<prefix>B`. */
    prefix?: string;
    /** Marker id for an edge, or "" for none; overrides `prefix`. */
    marker?(cls: string, id: string): string;
    /** Element id for an edge id (default: unchanged). */
    id?(id: string): string;
  }

  /** A process step: `[edgeId, nodeId(s), ms?]`; a null edge (or one named in `stages`) is a stage, not a move. */
  type AwStep = readonly [edge: string | null, node: string | readonly string[], ms?: number];

  interface AwProcessOptions {
    /** The flow's root; ids resolve inside it. */
    svg: Element;
    seq: readonly AwStep[];
    /** Ms before the first step (default 900). */
    start?: number;
    /** Default step length in ms (default 1000). */
    step?: number;
    /** Ms after the last step before the next cycle (default 1200). */
    hold?: number;
    /** Node(s) lit at the start of every cycle. */
    first?: string | readonly string[];
    /** Lane index by resolved node id; lighting the node lights `<lanePrefix><index>`. */
    lane?: Readonly<Record<string, number | string>>;
    lanePrefix?: string;
    /** Classes cleared from the flow each cycle (default `on`, `hot`). */
    clear?: readonly string[];
    /** Stage drawers by edge id: `fn(f, k, cycle)` with `f` 0..1 through the step. */
    stages?: Readonly<Record<string, (f: number, k: number, cycle: number) => void>>;
    /** Fraction of a step the dot takes to arrive (default 0.8). */
    arrive?: number;
    /** The token (default the first `.fm-dot`). */
    dot?: SVGElement;
    /** Maps edge and node ids per cycle (for flows that vary by cycle). */
    resolve?(id: string, cycle: number): string;
    /** Dot colour for an edge (default blue for class `b`, else purple). */
    colour?(path: SVGGeometryElement): string;
    /** Sound for step `k` (0 when the dot appears). */
    pop?(k: number): void;
    /** Reduced motion: draws the final state once instead of animating. */
    still?(): void;
    onFrame?(elapsed: number, cycle: number): void;
    onCycle?(cycle: number): void;
    /** Before the first step and after the last (`done` true). */
    onRest?(done: boolean, cycle: number): void;
    onMove?(k: number, f: number, arrived: boolean, cycle: number): void;
    /** Once per step, when the dot reaches its node. */
    onArrive?(k: number, node: string | readonly string[], cycle: number): void;
    onLight?(id: string, cycle: number): void;
  }

  interface AwProcess {
    /** Start of each step, ms into the cycle. */
    readonly at: readonly number[];
    /** End of the last step. */
    readonly end: number;
    /** Cycle length (end + hold). */
    readonly cycle: number;
    /** Call from the slide's `tick(t)`. After `CracktroDeck.animationLoops()` cycles (default 8) it holds the last frame of the final one. */
    tick(t: number): void;
    /** Lights node(s) and their lanes. */
    light(nodes: string | readonly string[]): void;
    /** Call from the slide's `enter`: restarts at cycle 0. */
    reset(): void;
    /** Current cycle, from 0 to `animationLoops() - 1` (unbounded when it is Infinity). */
    readonly cycleIndex: number;
  }

  interface AwCuesOptions {
    svg: Element;
    /** The token (default the first `.fm-dot`). */
    dot?: SVGElement;
    /** Sound when a flight starts. */
    pop?(k: number): void;
  }

  /** A cue sheet: a slide's script schedules cues and dot flights for one cycle, then plays them each frame. */
  interface AwCues {
    at(ms: number, fn: () => void): void;
    /** Flies the dot along edge `id` from `ms` for `dur` ms in `colour`; the edge is `.hot` meanwhile and `pop(k)` sounds at take-off. */
    flight(ms: number, id: string, dur: number, colour: string, k?: number): void;
    /** Drops every cue and the dot's flight; returns the sheet for `const { at, flight } = cues.clear()`. */
    clear(): AwCues;
    /** Runs due cues and places the dot at `u` ms into the cycle. */
    play(u: number): void;
  }

  /** A live visual for a concept slide: an element, reset on enter and ticked each frame. */
  interface AwVisual {
    el: HTMLElement;
    reset?(): void;
    tick?(time: number): void;
  }

  /** One agent of `aw.flock`: its target (`tx`, `ty`), position, velocity (px/s), release time (ms) and whether it has landed. */
  interface AwBoid {
    readonly i: number;
    tx: number;
    ty: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    at: number;
    seated: boolean;
  }

  interface AwFlockOptions {
    /** Where each agent lands, in the box's coordinates, and when it is released (ms after the first tick, default 0). */
    targets: readonly { x: number; y: number; at?: number }[];
    /** The box agents fly into; `reset()` spawns them just outside it. */
    width: number;
    height: number;
    /** Edges agents spawn beyond, taken in turn by consecutive flights of `flight` agents (default bottom, left, right; 24). */
    edges?: readonly ("bottom" | "left" | "right" | "top")[];
    flight?: number;
    /** How far outside the box each flight's pack spawns (px, default 0.35x the box's longer side, plus up to half that at
     * random); packs start loose and travel together, so the social forces show on the way in. */
    margin?: number;
    /** Top speed (px/s, default 760), steering force (px/s^2, 2600) and the distance inside which agents slow down to land (px, 260). */
    speed?: number;
    force?: number;
    slow?: number;
    /** Personal space (px, default 46), neighbour radius for alignment (default max(2.2x separation, 90)) and the
     * distance from the target over which separation and alignment fade out (default 4x separation). */
    separation?: number;
    neighbour?: number;
    fade?: number;
    /** Steering weights: seek the target (1), separation (1.8), heading alignment (0.7) and speed alignment (0.5). */
    weights?: Partial<Record<"seek" | "separation" | "alignment" | "speed", number>>;
    /** Seed of the spawn scatter (default 7). */
    seed?: number;
    /** Draw an agent after it moves (and when `reset()` spawns it). */
    onMove?(b: AwBoid): void;
    /** An agent landed on its target. */
    onSeat?(b: AwBoid): void;
  }

  /** A seeded boids simulation with no DOM; it starts settled until `reset()`. */
  interface AwFlock {
    readonly boids: readonly AwBoid[];
    readonly seated: number;
    readonly done: boolean;
    /** Spawn every agent outside the box and restart the release clock. */
    reset(): void;
    /** Advance by `dt` seconds at `ms` since the start (release times are compared with `ms`). */
    step(ms: number, dt: number): void;
    /** Advance to slide time `t` (ms) in 1/60 s steps; a gap over a second lands everyone. True once all have landed. */
    tick(t: number): boolean;
    /** Land every agent now. */
    settle(): void;
  }

  /** A concept slide: a kicker, a neutral problem line, the green answer line(s) and one live visual, moving horizontally. */
  interface AwConceptOptions extends Partial<Omit<Slide, "el">> {
    group: string;
    kicker: string;
    problem: string;
    answer: string | readonly string[];
    /** `split` (default): copy left, a 770px visual square right; `center`: the visual between problem and answer. */
    layout?: "split" | "center";
    visual?: HTMLElement | AwVisual;
    /** A full-body mascot leaning in from the bottom left: an image path, or its size and lean (default 411x565, 14°). */
    mascot?: string | { href: string; width?: number; height?: number; rotate?: number };
    /** Extra classes on the slide section. */
    cls?: string;
  }

  interface AwTilesOptions {
    /** Board size (n×n, default 7). */
    n?: number;
    /** Glyphs: `aw.icons` names render as icons, anything else as mono text. */
    glyphs?: readonly string[];
    /** Swatch colours. */
    palette?: readonly string[];
    /** Chance a tile lands as a glyph (default 0.2) and a glyph tile is grey (default 0.3). */
    mix?: number;
    grey?: number;
    /** Tiles flipped every `every` ms (default 2 per 110 ms). */
    flips?: number;
    every?: number;
    /** Random source (default Math.random), for deterministic boards. */
    rand?(): number;
  }

  interface AwRaceOptions {
    /** The blue lane: one lap of `ms` lands one mark. */
    slow: { label: string; ms: number };
    /** The green lane: each lap of `ms` lands a mark, up to `max`. */
    fast: { label: string; ms: number };
    max?: number;
    /** Wait before the first lap (default 1100 ms) and pause after the slow lap (default 1600 ms). */
    delay?: number;
    rest?: number;
    /** Separator between the lanes (default "VS"). */
    sep?: string;
    /** Mark icon (default "merge"). */
    icon?: string;
    onSlow?(): void;
    /** Called with the fast lane's count after each fast mark. */
    onFast?(count: number): void;
  }

  /** How decks pick agent engines: `workflow` (default) uses each workflow's declared engine, `random` a seeded draw. Set by the layout's `engines` key (`<meta name="cracktro-engines">`). */
  type EnginesMode = "workflow" | "random";

  /** How decks draw people: `mascots` (default) as mascots, `github` as @login with the GitHub avatar. Set by the layout's `people` key (`<meta name="cracktro-people">`). */
  type PeopleMode = "mascots" | "github";

  /** A person (or an engine agent) for `aw.who`, `aw.crew` and `aw.history` events. */
  interface AwWho {
    /** GitHub login; shown (with its avatar) only when the people mode is `github`. */
    login?: string;
    /** Sub-label, e.g. a role ("maintainer"). */
    role?: string;
    /** The mascot drawn in `mascots` mode (default: every mascot in turn by index, starting mona, ducky). */
    mascot?: Mascot;
    /** Draw an engine agent instead of a person. */
    engine?: Engine;
  }

  /** A resolved face: what to draw and how to label it. */
  interface AwWhoFace {
    kind: "mascot" | "github" | "engine";
    label: string;
    sub: string;
    /** Image URL (empty for engines). */
    src: string;
    mascot?: Mascot;
    engine?: Engine;
  }

  interface AwCrewMember extends AwWho {
    /** Relative bubble size (default 1). */
    weight?: number;
    /** Ring colours (several draw a conic ring); default the group colour. */
    colors?: readonly string[];
  }

  interface AwCrewGroup {
    name: string;
    /** Box (or row tag) and default ring colour (default #4493f8). */
    color?: string;
    members: readonly AwCrewMember[];
    /** The group's lead, drawn as a chip under the group name (resolved through `aw.who`). */
    host?: AwWho;
    /** Caption above the host's label (default "Hosted by"). */
    hostLabel?: string;
    /** Clusters: bubble columns in the box (default half the members, at most 4), e.g. the member count for one row. */
    cols?: number;
  }

  interface AwCrewOptions {
    groups: readonly AwCrewGroup[];
    /** `clusters` (default): one tinted box per group, side by side; `rows`: one labelled row per group, top to bottom;
     * `community`: a README-style contributor wall, one labelled block of round avatars per group, top to bottom.
     * Community ignores `weight`, `colors`, `host`, `cols`, `stack` and `legend`; avatars keep at least `min` pixels and
     * overlap when they would not fit, and their images load only on the first `reset()` or `tick()`. Members flock in
     * (`aw.flock`) from the bottom, left and right edges in list order while the group counts climb (from `tick()`);
     * with reduced motion the wall is still and the counts full. */
    layout?: "clusters" | "rows" | "community";
    /** Clusters: consecutive one-person groups share a column, stacked (default false). */
    stack?: boolean;
    /** Key for member ring colours, drawn above the top right corner. */
    legend?: readonly { label: string; color: string }[];
    /** Size of the visual (default 1680x620), gap between group boxes (36; community 28) and the largest cell (210;
     * community: the largest avatar, 96). */
    width?: number;
    height?: number;
    gap?: number;
    cell?: number;
    /** Community: the smallest avatar in pixels (default 40); more members overlap instead of shrinking. */
    min?: number;
    /** Seed of the entrance scatter and wobble phases. */
    seed?: number;
  }

  interface AwHistoryEvent {
    /** `YYYY-MM-DD` (UTC), or `YYYY-MM-DDTHH:MM` on every event for an axis in hours. */
    date: string;
    title: string;
    sub?: string;
    /** Accent of the card, stem and dot (default `#4493f8`). */
    color?: string;
    /** A milestone: larger card and dot. */
    big?: boolean;
    who?: AwWho;
  }

  interface AwHistoryOptions {
    events: readonly AwHistoryEvent[];
    /** Size (default 1920x700), axis y (height / 2), first event x (260) and stem lengths per lane level ([44, 196]). */
    width?: number;
    height?: number;
    axis?: number;
    start?: number;
    stems?: readonly number[];
    /** Gap between events: `minGap + sqrt(days) * scale`, at most `maxGap` (170, 30, 560). With times, gaps are to scale:
     * `scale` pixels an hour (300), and `minGap` and `maxGap` do not apply. */
    minGap?: number;
    maxGap?: number;
    scale?: number;
    /** Autoplay speed in px/s (220) and where the playhead sits in the view (0.62 of the width). */
    speed?: number;
    lead?: number;
    /** Accessible label (default: every event's date and title). */
    label?: string;
    /** Called when the playhead reaches an event moving forward. */
    onEvent?(e: AwHistoryEvent, i: number): void;
    /** Called as the playhead moves: progress 0..1 and the date under it (ms since epoch, UTC day; to the minute with times). */
    onProgress?(u: number, date: number): void;
  }

  /** A scrolling timeline the slide steps through: wire `onNext`/`onPrev`/`onKey` to `next`/`prev`/`key`. */
  interface AwHistory extends AwVisual {
    /** Number of stops (events plus the end). */
    readonly stops: number;
    /** Lands before the first event (`dir` 1) or at the end with every card shown (`dir` -1). */
    reset(dir?: number): void;
    tick(time: number): void;
    /** Glides to the next stop (or stops autoplay); false at the end. */
    next(): boolean;
    /** Glides back a stop; false at the start. */
    prev(): boolean;
    /** Toggles (or sets) autoplay at `speed`. */
    play(on?: boolean): void;
    /** A toggles autoplay, . jumps to the end (P, Home and End stay deck keys); true when handled. */
    key(e: KeyboardEvent): boolean;
    /** Index of the current stop (-1 before the first event). */
    at(): number;
    /** `[done, total]` for a slide's `steps()`: one step per stop; while playing, a step stays pending. */
    steps(): [number, number];
  }

  interface AwActivityOptions {
    /** First day, `YYYY-MM-DD` (UTC). */
    start: string;
    /** One non-negative count per consecutive day from `start`. */
    counts: readonly number[];
    /** Square size and gap (11, 3). */
    cell?: number;
    gap?: number;
    /** Five colours: empty, then quartile levels 1-4 of the non-zero days (GitHub's dark greens). */
    colors?: readonly string[];
    /** Caption under the grid, e.g. `Commits to main per day`, and the unit after the running total. */
    caption?: string;
    unit?: string;
    /** Accessible label (default: caption, total and date range). */
    label?: string;
  }

  /** A GitHub Insights-style contribution grid filled up to a date. */
  interface AwActivity extends AwVisual {
    /** Number of days. */
    readonly days: number;
    /** Fills the grid up to a date (ms since epoch or `YYYY-MM-DD`; before `start` empties it, omitted fills it all). */
    show(date?: number | string | null): void;
    /** Number of days shown. */
    shown(): number;
  }

  /**
   * `CracktroDeck.aw`: helpers for drawing GitHub Agentic Workflows. Append their elements or fragments
   * to an SVG, or pass them to `svg()`. The runtime styles the `fm-*` classes; a deck's CSS may override them.
   * Labels are plain text and do not need escaping.
   */
  interface AW {
    /** Engines in seed order. */
    readonly engines: readonly Engine[];
    /** Display names by engine. */
    readonly names: Readonly<Record<Engine, string>>;
    readonly brands: Readonly<Record<Engine, Readonly<Brand>>>;
    /** Octicon and engine-mark path lists (24 grid, `merge` 16); `icon()` names. */
    readonly icons: Readonly<Record<AwIconName, readonly string[]>>;
    /** Avatar asset paths by mascot. */
    readonly avatars: Readonly<Record<Mascot, string>>;
    /** Escapes `& < > "` for legacy markup consumers. Do not escape DOM labels. */
    esc(text: unknown): string;
    /** An engine's brand; unknown engines get Copilot's. */
    brand(engine: string): Brand;
    /** An engine's display name, else the id. */
    name(engine: string): string;
    /** `fill` (and ring `stroke`) attributes for an engine's disc. */
    disc(engine: string): string;
    /** Colour of the mark on an engine's disc. */
    fg(engine: string): string;
    /** Colour of an engine's bare mark on the dark canvas. */
    mark(engine: string): string;
    /** Inline style (`background`, `boxShadow`) for an HTML engine avatar. */
    avatarStyle(engine: string): { background: string; boxShadow: string };
    /** An engine picker; pass each call the workflow's declared engine. `workflow` mode returns it (copilot when omitted); `random` mode draws the next engine of a seeded sequence (default seed `0x6a77`, all engines). A deck opened on a tour with an `engine` returns that engine in either mode. */
    pickEngine(seed?: number, list?: readonly string[]): (engine?: string) => string;
    /** The deck's engines mode, from `<meta name="cracktro-engines">`; anything but `random` is `workflow`. */
    enginesMode(): EnginesMode;
    /** The engine fixed by the tour the deck was opened on (`Tour.engine`), which `pickEngine` returns; `null` when none. */
    tourEngine(): Engine | null;
    /** Path grid of an icon (24, `merge` 16). */
    grid(name: AwIconName): number;
    /** An icon centred at `x`,`y`, `size` units square (default fill `#f0f6fc`; `null` or `""` inherits). Throws on an unknown icon. */
    icon(name: AwIconName, x: number, y: number, size: number, fill?: string | null): SVGGElement;
    /** Register a custom SVG group's tooltip or evidence with the slide dialog. */
    tooltipAttrs(tooltip?: AwTooltip, evidence?: Evidence): Record<string, string | number> | null;
    /** A standalone `<svg>` of an icon, for HTML. */
    iconSvg(name: AwIconName, fill?: string): SVGSVGElement;
    /** An agent node: engine disc and mark, with an optional label pill. */
    agent(o: AwAgent): SVGGElement;
    /** An engine disc with a centred mark (the agent node without group or pill), e.g. a Copilot avatar or a workflow icon. */
    badge(o: AwBadge): DocumentFragment;
    /** A person node: mascot avatar in a ring, with a role pill. Throws on an unknown role or a non-mascot avatar. */
    person(o: AwPerson): SVGGElement;
    developer(o: Omit<AwPerson, "role">): SVGGElement;
    maintainer(o: Omit<AwPerson, "role">): SVGGElement;
    /** A community contributor (ducky, green ring). */
    contributor(o: Omit<AwPerson, "role">): SVGGElement;
    /** A circular `<clipPath>` for avatars, to share one across person nodes. */
    avatarClip(id: string): SVGClipPathElement;
    /** An output box (`.fm-out`): an icon in a rounded square. */
    box(o: AwNode & { icon: string; fill?: string }): SVGGElement;
    /** A label pill (`.fm-pill`, `cls` `b` blue, `g` grey); the text centres right of `x`, leaving room for a node disc. */
    pill(o: { x: number; y: number; w: number; label: string; cls?: string }): SVGGElement;
    /** A rounded chip with an icon and label centred at `cx`. */
    chip(o: { cx: number; y: number; w: number; icon: string; label: string }): DocumentFragment;
    /** An arrowhead `<marker>` (default 7 units) for `marker-end="url(#<id>)"`; place inside `<defs>`. */
    arrow(id: string, fill: string, size?: number): SVGMarkerElement;
    /** Arrowhead markers `<prefix>P` (purple, agent work) and `<prefix>B` (blue, people and GitHub); place inside `<defs>`. */
    arrows(prefix: string): DocumentFragment;
    /** A flow edge (`.fm-wire`); with `prefix`, it ends in that prefix's arrowhead. */
    wire(o: { id?: string; d: string; color?: "p" | "b"; prefix?: string }): SVGPathElement;
    /** An `<svg>` element (default class `fm-svg`) with DOM children; `label` makes it an accessible image. */
    svg(o: { cls?: string; viewBox?: string; label?: string }, ...children: Child[]): SVGSVGElement;
    /** A swimlane header: the band, lane titles (ids `<id><i>`, `.mra-lane`) and dividers `height` tall. */
    lanes(rows: readonly AwLane[], o: { id: string; width: number; height: number }): DocumentFragment;
    /** Flow edges (`.fm-wire`), each followed by its `.mra-l` label, which lights while the edge is `.hot`. */
    edges(rows: readonly AwEdge[], o?: AwEdgeOptions): DocumentFragment;
    /** Ease in-out (quadratic) on 0..1. */
    ease(u: number): number;
    /** Start of each step and the end of the last, for steps of `ms` or `step`. */
    timeline(seq: readonly AwStep[], start: number, step: number): { at: number[]; end: number };
    /** A looping process: a token walks `seq`, lighting nodes and lanes, with hooks for slide-specific drawing. */
    process(o: AwProcessOptions): AwProcess;
    /** A scripted process: cues and dot flights a slide schedules per cycle and plays each frame. */
    cues(o: AwCuesOptions): AwCues;
    /** A concept slide (`.cn`), ready for `slides.push`; it resets and ticks its visual before the slide's own hooks. */
    concept(o: AwConceptOptions): Slide;
    /** A light, gridless concept band theme (soft grey, black glows); override `ang`, `accent`, `music` and the rest. */
    conceptTheme(o?: Partial<Theme>): Theme;
    /** A board of green swatches and code glyphs flipping over: code turning into features. */
    tiles(o?: AwTilesOptions): AwVisual;
    /** Two lanes racing: one slow lap against many fast ones, each landing a mark in its tray. */
    race(o: AwRaceOptions): AwVisual;
    /** The deck's people mode, from `<meta name="cracktro-people">`; anything but `github` is `mascots`. */
    people(): PeopleMode;
    /** Resolves a person: an engine, `@login` with its GitHub avatar (`github` mode only; throws on an invalid login), else a mascot (logins ignored). */
    who(p: AwWho, i?: number): AwWhoFace;
    /** A seeded random source (mulberry32) on [0, 1). */
    rand(seed: number): () => number;
    /** Boids: agents fly in from the box edges to their targets, with separation, heading and speed alignment (see AwFlock). */
    flock(o: AwFlockOptions): AwFlock;
    /** A horizontal, scrolling timeline of dated events with a big outlined month (or hour), stepped by the slide. */
    history(o: AwHistoryOptions): AwHistory;
    /** A GitHub Insights-style contribution grid (one square per day) that fills up to a date, e.g. following `history`'s `onProgress`. */
    activity(o: AwActivityOptions): AwActivity;
    /** People and agents as floating bubbles in labelled group boxes; they push apart and dodge the pointer. */
    crew(o: AwCrewOptions): AwVisual;
  }

  interface API {
    /** Attach workers/<name>.js to a slide before entry. Calls run serially; leave aborts pending calls. */
    registerWorker<Args extends unknown[] = unknown[], Result = unknown>(slide: Slide, name: string): {
      (...args: Args): Promise<Awaited<Result>>;
      /** Number of calls awaiting replies, including the running call. */
      pending(): number;
    };
    /** Link to a work cited on this slide. The label defaults to its bibliography ID. */
    hbib(ref: string, label?: Child): HTMLAnchorElement;
    /** Create an SVG root. Use s() for its SVG children. */
    h(tag: "svg", attrs?: ElementAttrs, ...children: Child[]): SVGSVGElement;
    /** Append children in order, recursively flattening arrays and omitting null and undefined. */
    h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs?: ElementAttrs, ...children: Child[]): HTMLElementTagNameMap[K];
    h(tag: string, attrs?: ElementAttrs, ...children: Child[]): HTMLElement | SVGSVGElement;
    /** Create an SVG element in its namespace, preserving camel-cased attributes such as viewBox. */
    s<K extends keyof SVGElementTagNameMap>(tag: K, attrs?: ElementAttrs, ...children: Child[]): SVGElementTagNameMap[K];
    /** Build literal SVG text labels with shared attributes and per-label overrides. */
    svgLabel(defaults?: ElementAttrs): (x: number, y: number, value: string | number, attrs?: ElementAttrs) => SVGTextElement;
    /** Native slider that keeps navigation keys local. Programmatic value changes do not fire onInput. */
    rangeInput(label: string, options: { min: number; max: number; value: number; step?: number }, onInput?: (value: number) => void): HTMLInputElement;
    letters(text: string, className?: string): HTMLElement;
    resetIndex(): number;
    /** A key cap: `<kbd class="cr-kbd">`. */
    kbd(key: Child): HTMLElement;
    /** Key caps side by side (`span.cr-keys`), one per key; arrays are flattened. */
    keys(...keys: (Child | readonly Child[])[]): HTMLElement;
    /** A slide heading, `header.cr-head`: an optional `.kicker`, an `h2` title and an optional `p.cr-lede`. */
    head(kicker: Child, title: Child, lede?: Child): HTMLElement;
    /** Reframe this node in a spread. rect places it in the panel; focus zooms into a visual.
     * Both are [left, top, width, height] fractions of the panel and source element respectively. */
    preview<T extends HTMLElement | SVGSVGElement>(element: T, role: "title" | "visual", rect?: ImageRect, focus?: ImageRect): T;
    /** A card, `div.cr-card`: an optional `.cr-card-label`, an optional `h3` title, then the body. */
    card(label: Child, title: Child, ...body: Child[]): HTMLElement;
    /** A dictionary entry slide (`section.slide.cr-def`) defining one term: headword, pronunciation, part of speech, numbered senses with examples, origin and see-also. Returns a complete slide marked `definition: true`; Story Rank exempts it when slides.md declares `slide-type: definition`. Throws on an invalid config. */
    definition(cfg: Definition): Slide & { definition: true };
    /** Returns an inline button opening a compact definition dialog. Insert at the first on-slide use only. */
    acronym(cfg: Acronym): HTMLButtonElement;
    /** Place an existing template element on the left and a separate HTML or SVG visualization on the right. Moves both elements into a new slide root and removes the template's `slide` class. */
    splitSlide(content: HTMLElement, visual: Element): HTMLElement;
    /** Frame a local manifest asset with its alt. Generated and AI-edited frames require at least 196 × 56 stage pixels for the automatic “Made by AI” disclosure. */
    image(id: string, options?: ImageOptions): HTMLElement;
    /** Manage descendant data-step items (integer 0..n) with cr-reveal-item and exactly one cr-reveal-future/current/previous class, and toggle cr-reveal-lit on descendants whose data-lit lists the current step ("1 3"). Mirrors the step on `el.dataset.step`, snaps to step `n` with `cr-still` on `still()`, and calls `options.onStep(step, n, meta)` after every change. n is the consumable press count; omitted/0 keeps every item current and visible. Items are captured at construction. Throws on invalid counts, markers or options. */
    reveal(el: HTMLElement, n?: number, options?: RevealOptions): Reveal;
    /** Step state machine for slides driven by JS/SVG/canvas updates: manages `0..n` steps, `enter(dir)`, `reset(dir)`, `onNext()`, `onPrev()`, `still()` (toggling `cr-still` on `options.el`), and optional `describe`. */
    stepper(n?: number, options?: StepperOptions): Stepper;
    /** Keep 2–4 labeled panels visible and focus them in order using the ordinary slide-step hooks; optional `extra` descriptions add trailing deck-owned beats. */
    compare(el: HTMLElement, options: CompareOptions): Stepper;
    /** Create one inert same-origin iframe on enter and load src only after activation; repeated entry is idempotent. leave invokes window.cracktroDispose once before removal. Shift+Esc returns focus to the deck. */
    interactiveFrame(host: HTMLElement, options: InteractiveFrameOptions): InteractiveFrame;
    /** Agentic source highlighting: renders code the agent coloured with terminal ANSI SGR escape codes (`\x1b[…m`: bold 1, dim 2, italic 3, underline 4, inverse 7, strike 9, their resets, colours 30-37/90-97 and backgrounds 40-47/100-107, `38;5;n` and `38;2;r;g;b`, 39/49 defaults, 0 reset) as a `pre.cr-ansi` of `.cr-ansi-l` lines of styled spans (never markup). Other escape sequences are dropped; SGR state carries across lines. Colours 0-15 use the `--cr-ansi-0`…`--cr-ansi-15` CSS variables (GitHub dark terminal palette). Throws on invalid `src`, `first` or `mark`. `ansi.strip(text)` removes the codes. */
    ansi: ((src: string | readonly string[], options?: AnsiOptions) => HTMLPreElement) & { strip(text: string): string };
    /** Render source immediately, then apply Monarch tokens from a shared Web Worker in place. `deck().whenSettled()` waits for highlighting. */
    snippet(src: string | readonly string[], options?: AnsiOptions): HTMLPreElement;
    /** Register a reviewed, data-only Monaco grammar before its first use in this deck. */
    registerGrammar(language: string, grammar: MonarchGrammar): void;
    /** A Show evidence button for a slide (localized decks translate its name, the panel title and notes; excerpt lines stay verbatim): it opens `cfg` in a modal panel and holds the slide (clock, tick, CSS animations) until Esc or Close returns focus to it; a linked presenter or audience window opens and closes the same panel. Throws on an invalid config. */
    evidence(cfg: Evidence): HTMLButtonElement;
    /** A Show the math button for a number on a slide: it opens the same panel as `evidence`, with `cfg.title` and native MathML. In a localized deck the button name, title, text and step text follow the active language through source matching of reviewed resource values (formulas stay as authored). Use `steps` to interleave explanatory paragraphs with formulas in result-first order; functions are called when the panel opens, so live values can be shown. Throws on an invalid config or formula. */
    explain(cfg: Explain): HTMLButtonElement;
    /** Renders an AsciiMath-style formula as a native MathML `<math>` element (`display: true` for a block). Numbers become `mn`, words `mi` (Greek names such as `lambda`, `mu`, `rho` become their letters), `"quoted text"` `mtext`; `a/b` is a fraction, `x_i` and `x^2` are scripts (`sum` and `prod` take limits), `sqrt x` a root; `*` is a centred dot, `xx` ×, and `<=` `>=` `!=` `~~` `->` `=>` `+-` their glyphs. Brackets group; a group used as a fraction operand, script or root argument drops them. Throws on unbalanced brackets. */
    math(src: string, options?: { display?: boolean }): MathMLElement;
    /** Opens `cfg` in a modal phone dialog over the deck (replacing an open one) and returns its close function. While open the page is inert and deck keys, clicks and swipes are swallowed; Esc, Done or a backdrop click closes it and returns focus. */
    phone: ((cfg: Phone) => () => void) & { close(): void; isOpen(): boolean };
    /** Share built-in script loads and forward visits to one mounted set of slide hooks. */
    lazyEngine(id: LazyEngineId, options: LazyEngineOptions): Required<EngineHooks>;
    /** Lazy WebGL2 scene, or `{ cad }` parametric model, behind the full slide or inside a positioned host. See cracktro3d.md and cracktrocad.md. */
    scene3D(el: HTMLElement, scene: object, options?: { host?: HTMLElement; [key: string]: unknown }): Required<Pick<Slide, "enter" | "leave" | "tick" | "remaining" | "still">>;
    /** Optional graph-sampled WebGL1 visual. Keep the explanation in HTML or SVG. */
    shader(el: HTMLElement, effect: { shader: string | object; params?: object; bind?: Record<string, string> }, options?: { host?: HTMLElement; [key: string]: unknown }): ReturnType<API["scene3D"]>;
    /** Registers a slide module (deck/<id>.js) for the next `create` without `slides`; load order is deck order. Throws on a missing id or build, or a duplicate id. */
    slide(module: SlideModule): void;
    /** Add a top-level dock button before or after create/load. Returns a function that removes this registration. */
    registerToolbarButton(options: ToolbarButton): () => void;
    create(config?: Config): Controller;
    /** Built-in skins to list in `config.skins` or spread and extend. `github`: GitHub Universe light and Primer dark, with opt-in slide templates. `academic`: white research slides with serif headings. `science`: white figure-ready slides with Okabe–Ito `--sci-*` data tokens, math type and booktabs tables. `business`: white product, sales and executive slides with KPI tokens. `dracula`: Dracula dark and a white light for code demos, with code tour and device templates. `broadcast`, `courtroom`, `weather`, `flightdeck` and `playbill`: community looks with author-facing image guidance and skin-specific styling tokens. */
    readonly skins: Readonly<{
      github: Readonly<Skin & { slideTemplates: Readonly<GitHubSlideTemplates> }>;
      academic: Readonly<Skin>;
      science: Readonly<Skin>;
      business: Readonly<Skin>;
      editorial: Readonly<Skin>;
      fieldbook: Readonly<Skin>;
      workshop: Readonly<Skin>;
      poster: Readonly<Skin>;
      gallery: Readonly<Skin>;
      circuit: Readonly<Skin>;
      folio: Readonly<Skin>;
      tempo: Readonly<Skin>;
      transit: Readonly<Skin>;
      storybook: Readonly<Skin>;
      broadcast: Readonly<Skin>;
      courtroom: Readonly<Skin>;
      weather: Readonly<Skin>;
      flightdeck: Readonly<Skin>;
      playbill: Readonly<Skin>;
      tabletop: Readonly<Skin>;
      comics: Readonly<Skin>;
      recipe: Readonly<Skin>;
      pattern: Readonly<Skin>;
      chalkboard: Readonly<Skin>;
      labpaper: Readonly<Skin>;
      koka: Readonly<Skin>;
      dracula: Readonly<Skin & { slideTemplates: Readonly<DraculaSlideTemplates> }>;
    }>;
    /** Reads `config.content`, passes it to `config.parse` (which owns the format) and calls `create` with the result merged over the rest of `config`. Rejects, and dispatches the window event `cracktro:error` (`detail.error`), when reading, parsing or creating fails; a fetch from a `file://` page names HTTP serving as the fix. */
    load(config: LoadConfig): Promise<Controller>;
    /** WebAudio game music and action sounds for `config.sound`, declared as data or a function of the voice kit. */
    synth(def?: SynthDef | ((kit: SynthKit) => SynthDef)): Sound & Record<string, any>;
    /** Plays a ui sound through the running deck's `config.sound` (silent before `create`, when muted, embedded or in the presenter view); simulator controls use it for their mechanical feedback. */
    uiSound(kind: SynthUiKind, opts?: SynthUiOptions): void;
    /** The controller the last `create()` returned, or `null` before one ran; scripts and tests reach the running deck here. */
    deck(): Controller | null;
    /** The resolved family list for a type role, for canvas text (ctx.font cannot read CSS variables). */
    font(role?: "sans" | "display" | "mono"): string;
    /** True when the viewer turned animations off (Q, a link's `motion=0`) or the system asks for reduced motion; slide code checks it instead of `matchMedia`. */
    reducedMotion(): boolean;
    /** The deck's `config.animationLoops` (default 8; `Infinity` means never capped). A slide's own `tick` loop clamps with it: `Math.min(t - start, CracktroDeck.animationLoops() * cycle - 1)`. */
    animationLoops(): number;
    /** The current slide's clock in ms, `performance.now()` less the time it spent parked by a jump out of a tour (the clock `tick(t)` gets); slide code times its steps with it so a resumed tour continues from the exact step it left. */
    now(): number;
    /** True when the page loaded as an embedded slide (`?slide=<id>&embed=1`): one inert, silent slide with optional references outside the stage. */
    readonly embed: boolean;
    /** True in the presenter window (`#<id>&presenter=<sid>`, <sid> pairing it with the audience window that opened it): live slide beside notes, next slide, timer and controls, synced with the audience window. */
    readonly presenter: boolean;
    /** Helpers for drawing agentic workflows: engines, Octicons and flow nodes (agents, people, outputs, wires). */
    readonly aw: AW;
    readonly icons: IconRegistry;
    /** The deck's fuzzy matcher, shared by the slide search and the graph viewer's node search. engine/graph.js keeps an identical copy for its search worker. */
    readonly fuzzy: Readonly<{
      /** Tightest window `[start, end)` of `text` holding the characters of `term` in order (at most 1.5× the term's length), or `null`. */
      bounds(text: string, term: string): [number, number] | null;
      /** Score for a window from `bounds`: term length / window width, plus word-start and early-match bonuses. */
      score(text: string, bounds: [number, number], n: number): number;
    }>;
    /** The Cracktro release this runtime shipped in, stamped by the runtime bundle or by the scaffold from `gh skill install` metadata; `null` for an unversioned source checkout or copy. */
    readonly release: Release | null;
  }

  /** A canonical Cracktro release: `repo` is always `githubnext/cracktro`, `tag` an immutable `vMAJOR.MINOR.PATCH` tag. */
  interface Release {
    readonly repo: string;
    readonly tag: string;
  }
}

/** Brand Grid (engine/brand-grid.js, opt-in): a scale-adaptive, constraint-aware logo slide. Guide: brand-grid.md. */
declare namespace CracktroDeck {
  /** One namespaced logger: a no-op unless its namespace is enabled. A lone function argument is called lazily. */
  interface DebugLogger {
    (...args: any[]): void;
    enabled: boolean;
    readonly namespace: string;
    extend(sub: string, sep?: string): DebugLogger;
  }

  /** debug.js's factory (window.CracktroDebug; Node: skills/cracktro/debug.mjs). */
  interface DebugFactory {
    (namespace: string): DebugLogger;
    /** Replaces the enabled patterns: comma- or space-separated, `*` wildcards, `-` prefix excludes. */
    enable(patterns: string): void;
    /** Disables every namespace and returns the previous patterns. */
    disable(): string;
    enabled(namespace: string): boolean;
    /** Output sink: console.debug in browsers, console.error (stderr) in Node. */
    log(...args: any[]): void;
  }
}

declare namespace CracktroDeck.BrandGrid {
  type Status = "verified" | "unknown" | "restricted" | "unresearched";
  type Rule = "scale" | "move" | "opacity" | "clip" | "rotate" | "recolor" | "effects";
  type ModeId = "spotlight" | "grid" | "reveal" | "zoom" | "mosaic" | "wall" | "cohorts";
  type Entrance = "universe" | "rows" | "scatter";
  type Rotation = "rows" | "regions" | "cohorts" | "columns" | "scatter";
  type Exit = "cascade" | "reverse" | "collapse" | "sweep";

  interface Mode {
    id: ModeId;
    /** Largest brand count the mode is preferred for (a preference, never a capacity promise). */
    max: number;
    label: string;
    /** Logos in the recognition wave. */
    recognition: number;
    /** Wave size multiplier during expansion. */
    growth: number;
    /** Most logos the mode shows at once (the computed capacity still wins). */
    visible: number;
    rotation: Rotation;
  }

  /** A local brand: an approved SVG (`svg` markup) or PNG/SVG file (`src`); a local id takes precedence over the upstream slug. */
  interface LocalBrand {
    id: string;
    name?: string;
    /** Artwork width / height. */
    aspect: number;
    svg?: string;
    src?: string;
    fill?: string;
    aka?: string[];
    /** Inline brand-guidelines record (schema.json), instead of a registry entry. */
    meta?: unknown;
    /** Fictional demonstration brand. */
    synthetic?: boolean;
  }

  interface CatalogEntry {
    id: string;
    name: string;
    source: "simple-icons" | "local" | "synthetic";
    aspect: number;
    fill: string | null;
    render: { kind: "glyph" | "svg" | "img"; [k: string]: unknown };
    status: Status;
    /** Brand-guidelines record (registry or inline `meta`), or null when unresearched. */
    record: unknown | null;
    /** Upstream says the brand publishes guidelines. */
    guidelines?: boolean;
    aka: string[];
  }

  interface Catalog {
    /** `slug`, `si:<slug>` (force upstream) or `local:<id>` (force local). */
    get(id: string): CatalogEntry | null;
    search(query: string, limit?: number): CatalogEntry[];
    readonly size: number;
    readonly upstream: unknown;
    readonly registry: Record<string, unknown>;
  }

  /** A brand that passed resolve(): renderable, with its mechanically enforceable constraints. */
  interface Brand {
    id: string;
    /** Non-negative prominence score supplied by the slide author; omitted means zero. */
    priority?: number;
    name: string;
    status: Status;
    variant: string | null;
    aspect: number;
    fill: string | null;
    /** Minimum logo height in stage px (verified minimum, draft fallback, and the recognition floor). */
    minH: number;
    clear: { ratio: number; basis: "height" | "width" | "min-side" | "max-side"; minPx: number };
    /** Effective motion permissions; internal mode may assume unknown opacity is allowed. */
    allow: Record<Rule, boolean>;
    synthetic: boolean;
    /** Shown with unverified fallbacks (draft or internal compliance). */
    draft: boolean;
    issues: string[];
  }

  interface Resolved {
    brands: Brand[];
    excluded: { id: string; name?: string; status?: Status; reasons: string[]; issues?: string[] }[];
    warnings: string[];
    /** Human review items: legal permission and trademark authorization are outside automated validation. */
    review: { id: string; detail: string }[];
  }

  interface Timing {
    fade: number;
    stagger: number;
    waveSpread: number;
    hold: number;
    holdMin: number;
    accelerate: number;
    saturate: number;
    swapOut: number;
    swapIn: number;
    /** Full-opacity seconds per logo when throughput starts. */
    exposure: number;
    /** Exposure floor as turnover accelerates. */
    exposureMin: number;
    rotateEvery: number | null;
    /** Allow rotation groups to start while earlier swaps are still fading (default false). */
    overlap: boolean;
    rotateAccelerate: number;
    /** Throughput seconds, or "auto": until every brand has been shown, capped by throughputMax. */
    throughput: number | "auto";
    throughputMax: number;
    final: number;
    exitFade: number;
    exitSpread: number;
    conclude: number;
  }

  interface CounterOptions {
    total: number;
    label: string;
    /** Count-up duration in seconds (default 12); the final reveal always shows the full value. */
    duration?: number;
    /** Round down to one significant digit and append + for totals of 10 or more. */
    approximate?: boolean;
  }

  /** Layout and choreography options (all optional; seconds for timing, stage px for sizes). */
  interface Options {
    stage?: { width: number; height: number };
    margin?: number;
    titleBand?: number;
    labelBand?: number;
    spacing?: number;
    density?: number;
    minLogoHeight?: number;
    maxLogoHeight?: number;
    maxLogoWidth?: number;
    optical?: number;
    /** Public decks must use strict. Internal mode is not for public use. */
    compliance?: "strict" | "draft" | "internal";
    /** Preview assumptions; minWidth optionally scales unknown minimum heights by artwork aspect. */
    fallback?: { minHeight?: number; minWidth?: number; clear?: number };
    mode?: ModeId | "auto";
    maxVisible?: number;
    /** Overlay area at the centre of the content rect (stage px), kept free of logos. Defaults to 480 x 240 when a counter is set. */
    reserve?: { w: number; h: number } | null;
    counter?: CounterOptions | null;
    anchors?: string[];
    waves?: number[] | null;
    entrance?: Entrance;
    rotation?: Rotation | "auto";
    exit?: Exit;
    final?: "current" | "prominent";
    easing?: string | [number, number, number, number];
    seed?: number;
    samples?: number;
    timing?: Partial<Timing>;
  }

  interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
  }

  interface Capacity {
    cols: number;
    rows: number;
    /** Most logos that fit at once at their minimum size and clear space. */
    capacity: number;
    cell: { w: number; h: number };
    content: Rect;
  }

  type StepItem =
    | { kind: "stay"; to: Rect }
    | { kind: "enter"; to: Rect; delay: number; dur: number }
    | { kind: "exit"; from: Rect; delay: number; dur: number };

  interface Step {
    phase: Frame["phase"];
    /** Start and end in timeline seconds. Item delays are relative to t0 and can be negative. */
    t0: number;
    t1: number;
    items: Map<string, StepItem>;
  }

  interface Plan {
    mode: ModeId;
    /** Phase start times in seconds: A recognition, B expansion, C saturation, D throughput, E final reveal, F departure. */
    marks: { A: number; B: number; C?: number; D?: number; E: number; F: number; conclude: number; end: number };
    steps: Step[];
    frame: { W: number; H: number; content: Rect; obstacles: (Rect & { kind: "title" | "reserve" })[] };
    /** Most logos present at once (the slide's DOM slot count). */
    maxPresent: number;
    options: Required<Options> & { timing: Timing };
    byId: Map<string, Brand>;
    [k: string]: unknown;
  }

  interface Frame {
    t: number;
    phase: "A" | "B" | "C" | "D" | "E" | "F";
    counter?: { text: string; label: string; opacity: number };
    logos: { id: string; x: number; y: number; w: number; h: number; opacity: number }[];
  }

  interface Finding {
    code: string;
    id: string;
    phase: string;
    /** Timeline second of the failing sampled frame. */
    t: number;
    detail: string;
  }

  interface Report {
    ok: boolean;
    /** Compliance mode used to plan the slide. */
    compliance: "strict" | "draft" | "internal";
    /** Preview modes are not for public use; false does not imply legal approval. */
    notForPublicUse: boolean;
    /** Constraint violations in sampled frames (intermediate animation states included). */
    errors: Finding[];
    warnings: string[];
    /** Smallest stage-to-CSS-pixel scale at which every verified minimum still holds; minimums are in stage pixels. */
    minDisplayScale: number;
    excluded: Resolved["excluded"];
    review: Resolved["review"];
    notes: string[];
    stats: { frames: number; ms: number };
    /** Mechanical brand constraints only; legal permission and trademark authorization need human review. */
    scope: string;
  }

  interface SlideConfig extends Options {
    /** Higher priorities claim central slots before lower priorities. Strings have priority zero. */
    brands: (string | { id: string; variant?: string; priority?: number })[];
    catalog?: Catalog;
    upstream?: unknown;
    local?: LocalBrand[];
    registry?: Record<string, unknown>;
    title?: string;
    subtitle?: string;
    /** The simple-icons web font (`catalog.mjs install` copies it to DECK/brand-fonts/), lazy-loaded when a glyph is shown. */
    fontUrl?: string;
    /** Optional on-stage label for synthetic data (otherwise it is in the accessible name and notes). */
    syntheticLabel?: string;
    /** Called before drawing each distinct timeline time, in seconds. */
    onRender?(t: number, plan: Plan): void;
    notes?: string;
    group?: string;
  }

  interface BrandSlide extends Slide {
    plan: Plan;
    resolved: Resolved;
    /** Validation of sampled frames (computed on first read). */
    readonly report: Report;
    /** `[0, 2]` before the final reveal, `[1, 2]` at it, and `[2, 2]` during departure. */
    steps(): [number, number];
    /** Jump to a timeline time in seconds (previews, recordings, tests). */
    seek(t: number): void;
  }

  interface API {
    readonly MODES: Mode[];
    readonly DEFAULTS: Required<Options> & { timing: Timing };
    readonly ENTRANCES: Entrance[];
    readonly ROTATIONS: Rotation[];
    readonly EXITS: Exit[];
    /** Band theme for a Brand Grid row: the concept slides' light gridless band, pure white. */
    theme(overrides?: Partial<Theme>): Theme;
    catalog(src?: { upstream?: unknown; local?: LocalBrand[]; registry?: Record<string, unknown> }): Catalog;
    resolve(list: SlideConfig["brands"], catalog: Catalog, options?: Options): Resolved;
    capacity(brands: Brand[], options?: Options): Capacity;
    recommend(count: number, capacity: number, options?: Options): { mode: ModeId; preferred: ModeId; label: string; reason: string };
    plan(brands: Brand[], options?: Options): Plan;
    sample(plan: Plan, t: number): Frame;
    validate(plan: Plan, resolved?: Resolved, options?: { labelled?: boolean; /** Stage-to-CSS-pixel scale the slide is shown at; warns when logos fall below their minimums. */ displayScale?: number }): Report;
    /** Fictional, clearly labelled demonstration brands with verified synthetic metadata. */
    synthetic(count: number, options?: { seed?: number }): LocalBrand[];
    loadFont(url?: string, family?: string): Promise<boolean>;
    slide(config: SlideConfig): BrandSlide;
    /** WCAG contrast ratio of a colour on white. */
    contrast(hex: string): number;
    easing(name: Options["easing"]): (x: number) => number;
  }
}

/** Micro-simulators (engine/sim.js, window.CracktroSim): models in dedicated workers behind a typed RPC contract. See simulator.md. */
declare namespace CracktroDeck.Sim {
  type Status = "STATUS_UNSPECIFIED" | "CREATED" | "INITIALIZING" | "READY" | "RUNNING" | "PAUSED" | "COMPLETED" | "CANCELLED" | "FAILED" | "DISPOSED";
  type Model = "fixed-step" | "discrete-event" | "event-driven" | "monte-carlo";
  /** proto3 field: [field number, scalar | enum | message | "google.protobuf.Any", label?]. */
  type Field = [number, string, ("repeated" | "optional")?];
  interface Position { time: number; step: number }
  interface Capabilities { model: string; backwardSeek: boolean; checkpointing: boolean; deterministic: boolean; replay: boolean; maxSpeed: number; dt?: number }
  interface Snapshot<S = any> {
    instanceId: string; runId: string; sequence: number; position: Position; status: Status; state: S;
    /** Snapshots merged into this one since the last delivery (COALESCE) or dropped from the queue (QUEUE). */
    coalesced: number; dropped: number; computeMs: number; error: string;
  }
  interface Control { status: Status; position: Position; runId: string; speed: number }
  interface SeekResult { reached: Position; exact: boolean; reproducible: boolean; reason: string; status: Status; runId: string }
  interface CallOptions { timeout?: number; signal?: AbortSignal }
  interface SliderOptions {
    /** Extra CSS class on the component root; the `.cr-sim-slider*` classes remain available. */
    className?: string;
    /** Formats the readout, accessible value, and tick labels. */
    format?(value: number): string;
    /** Optional help text displayed with and associated to the slider. */
    hint?: string;
    /** Show model-derived tick labels (default true; ranges over 20 steps show endpoints only). */
    ticks?: boolean;
  }
  interface Slider {
    el: HTMLElement;
    input: HTMLInputElement;
    output: HTMLOutputElement;
    ticks: HTMLElement;
    /** Unwires input and snapshot listeners. Call when removing the control before closing its simulator. */
    close(): void;
  }
  interface Context<C = any> {
    readonly time: number; readonly step: number; dt: number; config: C; seed: number;
    /** Seeded PRNG (restored with checkpoints); use it for reproducible randomness. */
    random(): number;
    token: CancelToken;
    shouldYield(): boolean;
    yield(): Promise<void>;
    resetSlice(): void;
  }
  interface CancelToken {
    readonly cancelled: boolean; readonly reason: SimError | undefined;
    throwIfCancelled(): void;
    onCancel(fn: (reason: SimError) => void): () => void;
  }
  interface SimError extends Error { code: number; codeName: string; details?: any }
  interface Command<I = any> {
    request: string; response: string;
    /** Read-only commands do not change the model, so they are not journaled for replay. */
    readonly?: boolean;
    /** Statuses in which the command is allowed (default: any live status). */
    when?: Status[];
    handle(internal: I, request: any, ctx: Context): any | Promise<any>;
  }
  /** Worker-side simulator definition for CracktroSim.simulator(def). */
  interface Definition<I = any, C = any> {
    /** Qualified service name, e.g. "acme.sim.v1.WorkQueue"; its package qualifies the domain types. */
    service: string;
    model?: Model;
    capabilities?: { backwardSeek?: boolean; checkpointing?: boolean; deterministic?: boolean; replay?: boolean; maxSpeed?: number };
    enums?: Record<string, string[]>;
    types: Record<string, Record<string, Field>>;
    /** Message type of the published state. */
    state: string;
    /** Message type of the Initialize/Reset config. */
    config?: string;
    /** Logical time per fixed step (default 1). */
    dt?: number;
    speed?: number;
    sliceMs?: number;
    publishHz?: number;
    checkpointEvery?: number;
    maxCheckpoints?: number;
    init(config: C, ctx: Context<C>): I | Promise<I>;
    /** Advances one step: returns the new logical time, undefined (time + dt or the peeked event time) or false (completed). */
    step(internal: I, ctx: Context<C>): number | void | false | Promise<number | void | false>;
    /** Time of the next event, or null when idle (discrete-event and event-driven models). */
    peek?(internal: I, ctx: Context<C>): number | null;
    publicState(internal: I, at: { time: number; step: number; config: C }): any;
    checkpoint?(internal: I): any;
    restore?(data: any, ctx: Context<C>): I;
    dispose?(internal: I): void | Promise<void>;
    commands?: Record<string, Command<I>>;
  }
  interface Pde1dField {
    name: string;
    /** Uniform initial value (default zero) or one value per cell. */
    initial?: number; values?: number[];
    velocity?: number; quadratic?: number; diffusion?: number;
    /** Constant forcing and a row of the linear reaction matrix, in declaration order. */
    source?: number; reaction?: number[];
    /** Fixed ghost values for open boundaries; omitted ends copy their adjacent cell. */
    left?: number; right?: number;
  }
  interface Pde1dTraffic {
    /** Ramp starts are fractions of the domain; rampWidth is in cells. */
    ramps?: number[]; rampWidth?: number; metered?: boolean;
    soundSpeed?: number; viscosity?: number; criticalDensity?: number; transitionWidth?: number;
    relaxation?: number; inflow?: number; rampSpeed?: number; demand?: number; cycle?: number;
    duty?: number; target?: number; freeRate?: number; gain?: number; maxRate?: number;
  }
  type DurationDistribution =
    | { kind: "constant"; value: number }
    | { kind: "uniform"; min: number; max: number }
    | { kind: "triangular"; min: number; mode: number; max: number }
    | { kind: "exponential"; rate: number }
    | { kind: "lognormal"; mean: number; sd: number };
  type Distribution = DurationDistribution | { kind: "bernoulli"; p: number } | { kind: "normal"; mean: number; sd: number };
  interface PipelineConfig {
    arrivalInterval?: number;
    stages: { name: string; serviceTime: number; workers?: number }[];
  }
  interface PipelineState {
    arrived: number;
    completed: number;
    stages: { name: string; workers: number; queued: number; busy: number; completed: number }[];
  }
  interface WorkflowConfig {
    graph: {
      entry: string;
      arrival?: DurationDistribution;
      nodes: {
        name: string; service: DurationDistribution; workers?: number; capacity?: number;
        next?: string[]; routing?: "roundRobin" | "shortest" | "random" | "all"; join?: string;
        retry?: { to: string; p: number; limit: number };
      }[];
    };
  }
  interface WorkflowState extends PipelineState {
    rejected: number; failed: number; retries: number; pendingRetries: number;
    throughput: number; meanLatency: number;
    stages: (PipelineState["stages"][number] & { blocked: number; utilization: number; meanWait: number })[];
  }
  interface AgentRule {
    from?: string; to?: string; chance?: number; neighborType?: string; neighborState?: string;
    resource?: string; cost?: number; attribute?: string; min?: number; add?: number; move?: boolean;
  }
  interface AgentsConfig {
    types: {
      name: string; count: number; state: string; x?: number; y?: number;
      attributes?: { name: string; value: number }[]; rules?: AgentRule[];
    }[];
    resources?: { name: string; capacity: number; initial?: number; refill?: number }[];
    grid?: { width: number; height: number }; sampleSize?: number;
  }
  interface AgentsState {
    count: number;
    types: {
      name: string; count: number; states: { name: string; count: number }[];
      attributes: { name: string; total: number }[];
    }[];
    resources: { name: string; available: number; consumed: number }[];
    sample: {
      id: number; type: string; state: string; x?: number; y?: number;
      attributes: { name: string; value: number }[];
    }[];
  }
  type DynamicsExpression =
    | { value: number }
    | { ref: string; lag?: number }
    | { op: "add" | "sub" | "mul" | "div" | "min" | "max"; args: [DynamicsExpression, DynamicsExpression] };
  interface DynamicsConfig {
    interval?: number; historyLimit?: number;
    stocks: { name: string; initial: number; capacity?: number }[];
    auxiliaries?: { name: string; equation: DynamicsExpression }[];
    flows: { name: string; from?: string; to?: string; rate: DynamicsExpression }[];
  }
  interface DynamicsState {
    time: number;
    stocks: { name: string; value: number }[];
    auxiliaries: { name: string; value: number }[];
    flows: { name: string; value: number }[];
    history: { time: number; stocks: number[]; auxiliaries: number[]; flows: number[] }[];
  }
  /** Missing indices are zero-based; retain a typed placeholder at every missing position. */
  type Variable = { name: string; missing?: number[] } & (
    | { values: number[]; labels?: never; booleans?: never }
    | { labels: string[]; values?: never; booleans?: never }
    | { booleans: boolean[]; values?: never; labels?: never }
  );
  type StatisticalEngine = "population" | "monteCarlo" | "inference" | "bayes" | "regression" | "causal";
  interface StatisticalOrigin {
    engine: StatisticalEngine; seed: number; step: number; algorithm: string;
  }
  interface StatisticalReport extends StatisticalOrigin {
    source?: StatisticalOrigin;
    assumptions: string[]; warnings: string[]; diagnostics: string[]; estimates: StatisticalResult[];
    design?: SamplingDesign; model?: FittedModel;
  }
  interface StatisticalState { report: StatisticalReport }
  type DataSource = Dataset | Population | Sample;
  interface Individual { id: string }
  interface Observation { individual: Individual; row: number }
  interface SamplingDesign {
    method: NonNullable<PopulationConfig["method"]>; replacement: boolean; count: number;
    strata?: string; cohort?: string; weight?: string;
  }
  /** individual, arm and pair refer to columns by name. */
  interface Dataset { columns: Variable[]; individual?: string; arm?: string; pair?: string; design?: SamplingDesign; source?: StatisticalOrigin }
  interface Population { size: number; data?: Dataset }
  interface Sample { data: Dataset; indices: number[]; design?: SamplingDesign }
  interface Interval { low: number; high: number; level: number; kind: string }
  interface HypothesisTest { statistic: number; pValue: number; alpha: number; reject: boolean }
  interface FittedModel { family: string; coefficients: StatisticalResult[]; prediction?: StatisticalResult }
  interface StatisticalResult {
    name: string; estimate: number; stderr?: number; low?: number; high?: number;
    interval?: Interval; test?: HypothesisTest;
  }
  type PopulationAttribute = { name: string } & (
    | { distribution: Distribution; expression?: never }
    | { expression: StatisticalExpression; distribution?: never }
  );
  interface PopulationConfig {
    population: Population;
    mixture?: { data: Dataset; weights: number[] };
    attributes?: PopulationAttribute[];
    outcome: string;
    cohort?: string;
    count: number;
    method?: "random" | "weighted" | "biased" | "cluster" | "stratified";
    replacement?: boolean;
    weight?: string;
  }
  interface PopulationState extends StatisticalState {
    size: number;
    draws: number;
    sample: Sample;
    populationMean: number;
    populationVariance: number;
    sampleMean?: number;
    sampleVariance?: number;
    error?: number;
    bias?: StatisticalResult;
    cohorts: { label: string; populationCount: number; sampleCount: number }[];
    distance?: number;
  }
  type InferenceConfig = { batch?: number; alpha?: number; comparisons?: number } & (
    | { method: "sampling"; data: DataSource; column: string; size: number }
    | { method: "independent" | "paired"; data: DataSource; a: string; b: string }
    | { method: "power"; size: number; effect: number; pilot?: StatisticalOrigin }
  );
  interface InferenceState extends StatisticalState {
    samples: number;
    cutoff: number;
    result?: StatisticalResult;
    theoreticalSE?: number;
    standardizedEffect?: number;
    extreme?: number;
    pValue?: number;
    reject?: boolean;
    falsePositive?: number;
    familyError?: number;
    adjustedFamilyError?: number;
    power?: number;
    falseNegative?: number;
  }
  type BayesConfig = (
    | { family: "beta"; alpha: number; beta: number }
    | { family: "normal"; mean: number; sd: number; noise: number }
    | { family: "binary"; baseRate: number; sensitivity: number; falsePositive: number }
  ) & (
    | { data: DataSource; column: string; truth?: never; count?: never }
    | { truth: number; count: number; data?: never; column?: never }
  ) & { level?: number };
  interface BayesDistribution extends StatisticalResult {
    sd: number; alpha?: number; beta?: number;
  }
  interface BayesState extends StatisticalState {
    family: BayesConfig["family"]; observations: number; last?: number; level: number;
    prior: BayesDistribution; posterior: BayesDistribution; predictive: BayesDistribution;
    likelihood: { successes?: number; mean?: number; sd?: number; logTrue?: number; logFalse?: number };
  }
  interface Partition { train: readonly number[]; validation: readonly number[]; test: readonly number[] }
  interface RegressionConfig {
    data: DataSource;
    predictors: string[];
    response: string;
    family?: "linear" | "logistic";
    ridge?: number;
    validation?: number;
    test?: number;
    partition?: Partition;
    predict?: number[];
  }
  interface RegressionScore {
    name: string;
    count: number;
    rmse: number;
    r2?: number;
    logLoss?: number;
  }
  interface RegressionObservation {
    index: number;
    split: string;
    fitted: number;
    residual: number;
    leverage?: number;
    standardized?: number;
    cook?: number;
  }
  interface RegressionState extends StatisticalState {
    fits: number;
    associations: { name: string; covariance: number; correlation: number }[];
    coefficients: StatisticalResult[];
    scores: RegressionScore[];
    observations: RegressionObservation[];
    prediction?: StatisticalResult;
    /** Training means and scales in predictor order; beta starts with the standardized model's intercept. */
    standardized?: { means: number[]; scales: number[]; beta: number[] };
  }
  type StatisticalExpression =
    | { value: number }
    | { ref: string; lag?: never }
    | { op: "add" | "sub" | "mul" | "div" | "min" | "max"; args: [StatisticalExpression, StatisticalExpression] };
  interface CausalConfig {
    /** Numeric exogenous rows shared by both worlds, cycled in source order. Defaults to one pass per batch. */
    data?: DataSource;
    nodes: ({ name: string } & (
      | { draw: Distribution; equation?: never; probability?: never }
      | { equation: StatisticalExpression; draw?: never; probability?: never }
      | { probability: StatisticalExpression; draw?: never; equation?: never }
    ))[];
    treatment: string; outcome: string; assumptions: string;
    stratum?: string; selection?: string; batch?: number;
  }
  interface CausalState extends StatisticalState {
    samples: number; assumptions: string; data: Dataset;
    groups: {
      name: string; counts: number[];
      observed: StatisticalResult[]; interventions: StatisticalResult[];
      association?: StatisticalResult; effect?: StatisticalResult;
    }[];
    standardized?: StatisticalResult;
  }
  interface MonteCarloConfig {
    batch?: number; quantiles?: number[]; histogram?: { min: number; max: number; bins: number };
    experiments: {
      name: string; inputs: Distribution[]; operation?: "sum" | "sumSquares" | "product" | "min" | "max";
      threshold?: number; scale?: number; offset?: number;
    }[];
  }
  interface MonteCarloState extends StatisticalState {
    samples: number;
    results: {
      name: string; mean: number; variance: number; stderr: number; ciLow: number; ciHigh: number;
      deltaMean: number; deltaStderr: number; quantiles: number[]; histogram: number[];
    }[];
  }
  type Pde1dConfig = { cells: number; length?: number } & (
    | { fields: Pde1dField[]; boundary?: "periodic" | "closed" | "open"; traffic?: never }
    | { traffic: Pde1dTraffic; boundary?: "open"; fields?: never }
  );
  interface Pde1dState {
    dx: number;
    fields: { name: string; values: number[]; integral: number; inlet: number; outlet: number }[];
    traffic?: {
      speed: number; throughput: number; backlog: number; metered: boolean;
      ramps: { queue: number; merged: number; arrived: number; meter: number }[];
    };
  }
  type VariationalEstimator = "score" | "score-cv" | "reparam";
  /** Mean-field Gaussian stochastic variational inference (engine/variational.js, sim/variational.md). */
  type VariationalConfig = {
    estimators?: VariationalEstimator[]; samples?: number; draws?: number; maxSteps?: number;
    schedule?: "adagrad" | "robbins-monro"; rate?: number; delay?: number; forget?: number;
    start?: { mean?: number[]; sd?: number[] };
  } & (
    | { target: "gaussian"; mean: number[]; cov: { values: number[] }[] }
    | { target: "mixture"; components: { weight: number; mean: number[]; sd: number[] }[] }
    | { target: "logistic"; x: { values: number[] }[]; y: (0 | 1)[]; priorSd?: number }
  );
  interface VariationalRun {
    estimator: VariationalEstimator; mean: number[]; sd: number[];
    /** Absent before the first step. `variance` is the summed per-parameter variance of the averaged gradient. */
    elbo?: number; average?: number; variance?: number;
    gradient: number[]; draws: number[]; diverged: boolean;
  }
  interface VariationalState {
    target: string; dimension: number; normalized: boolean; samples: number;
    optimum?: { mean: number[]; sd: number[] };
    runs: VariationalRun[];
  }
  interface VariationalDensityRequest { axes: number[]; lower: number[]; upper: number[]; size: number; at?: number[] }
  interface CreateOptions {
    name?: string;
    slide?: string;
    /** URL of a same-origin `.js` ES module imported by the worker. Functions and blob:, data: or cross-origin URLs are refused. */
    model?: string;
    /** Custom worker factory (CSP-restricted pages, tests); still a worker, never the main thread. */
    worker?: () => any;
    config?: any;
    seed?: number;
    timeout?: number;
    initTimeout?: number;
    closeTimeout?: number;
    delivery?: { mode?: "coalesce" | "queue"; window?: number; maxQueue?: number; maxRateHz?: number };
    recordLimit?: number;
    record?: number;
    onError?(e: SimError): void;
  }
  interface Handle<S = any> {
    /** Creation failure when the group could not start this worker. */
    readonly error?: Error;
    readonly name: string; readonly address: string; readonly instanceId: string; readonly slide: string;
    readonly status: Status; readonly runId: string; readonly position: Position;
    readonly capabilities: Capabilities | null; readonly info: any; readonly closed: boolean;
    readonly inputs: any[];
    ready: Promise<any>;
    latest(): Snapshot<S> | null;
    start(o?: CallOptions): Promise<Control>;
    pause(o?: CallOptions): Promise<Control>;
    resume(o?: CallOptions): Promise<Control>;
    reset(req?: { config?: any; seed?: number; reseed?: boolean }, o?: CallOptions): Promise<Control>;
    step(count?: number, o?: CallOptions): Promise<Control>;
    seek(target: { time?: number; step?: number }, o?: CallOptions): Promise<SeekResult>;
    setSpeed(speed: number, o?: CallOptions): Promise<Control>;
    cancel(reason?: string, o?: CallOptions): Promise<Control>;
    dispose(o?: CallOptions): Promise<Control>;
    inspect(recording?: boolean, o?: CallOptions): Promise<any>;
    call(method: string, req?: any, o?: CallOptions): Promise<any>;
    commands: Record<string, (req?: any, o?: CallOptions) => Promise<any>>;
    subscribe(fn: (s: Snapshot<S>) => void): () => void;
    onFrame(fn: (s: Snapshot<S>) => void): () => void;
    bind(el: Element, path: string | ((s: Snapshot<S>) => any), o?: { attr?: string; style?: string; prop?: string; format?(v: any, s: Snapshot<S>): any }): () => void;
    control(el: Element, name: string, o?: { value?: any; format?(value: any): string }): () => void;
    /** Builds an accessible, unstyled native range slider for a declared RANGE input. */
    slider(name: string, o?: SliderOptions): Slider;
    widget(names?: string[]): HTMLElement;
    /** knobs.js control for a declared input, by its `control` hint unless `o.as` overrides it. Needs `await CracktroSim.knobs()`. */
    knob(name: string, o?: Knobs.BindOptions): Knobs.Control;
    /** knobs.js two-thumb band over two RANGE inputs [low, high]. Needs `await CracktroSim.knobs()`. */
    band(names: [string, string], o?: Knobs.BandOptions): Knobs.Control<[number, number]>;
    /** knobs.js enclosure of wired controls (one per input when `layout` is omitted) plus a RESET button. */
    panel(layout?: Knobs.Layout | null, o?: Knobs.SimPanelOptions): Knobs.Panel;
    close(o?: { timeout?: number }): Promise<void>;
    stats(): any;
  }
  interface AttachSpec {
    sims: Record<string, CreateOptions>;
    autostart?: boolean;
    /** Drive fixed-step workers together instead of starting their independent clocks. */
    sync?: boolean;
    closeTimeout?: number;
    ready?(sims: Record<string, Handle>, slide: Slide, clock?: GroupClock): void;
    /** Initialization or runtime failure of a synchronized group. */
    onError?(error: SimError): void;
  }
  interface GroupClock {
    /** Common checkpoints per logical second. Position and controls count these checkpoints. */
    readonly hz: number;
    readonly running: boolean;
    readonly position: Position;
    start(): void;
    pause(): Promise<void>;
    step(count?: number): Promise<void>;
    seek(step: number): Promise<void>;
    onFrame(fn: (snapshots: Record<string, Snapshot>, position: Position) => void): () => void;
  }
  interface Group {
    /** Live handles while the slide is active, null otherwise. */
    readonly sims: Record<string, Handle> | null;
    /** Only for sync groups; use after ready. */
    readonly clock: GroupClock | null;
    open(): Promise<void>;
    close(): Promise<void>;
  }
  interface API {
    Code: Record<string, number>;
    SimError: new (code: number, message: string, details?: any) => SimError;
    CancelToken: new (parents?: CancelToken[]) => CancelToken;
    SERVICE: string;
    simulator<I, C>(def: Definition<I, C>): any;
    distributionType: Record<string, Field>;
    statistics: {
      register<I, C>(engine: StatisticalEngine, def: Definition<I, C> & {
        summarize(state: any, config: C): Pick<StatisticalReport, "estimates" | "model"> & Partial<Pick<StatisticalReport, "warnings" | "diagnostics">>;
      }): void;
      powerFrom(state: MonteCarloState, experiment: string, size: number): InferenceConfig;
      checkRows(origin: StatisticalEngine, target: StatisticalEngine): void;
      splitFrom(state: PopulationState | CausalState, validation: number, test: number, seed: number): { data: Dataset; partition: Partition };
      partition(rows: number, validation: number, test: number, random: () => number): Partition;
      dataFrom(state: PopulationState | CausalState, target: "inference" | "bayes" | "regression" | "causal"): Dataset;
      invalid(message: string): never;
      dataset(source: DataSource): Dataset;
      stream(seed: number, name: string): () => number;
      replicate(ctx: Context, pending: { samples: number }, target: number, trial: (n: number) => void, work?: number): Promise<void>;
      serialize(value: unknown): string;
      catalog: Record<StatisticalEngine, {
        purpose: string; inputs: string[]; outputs: string[]; next: StatisticalEngine[];
        limits: Record<string, number>; assumptions: string[]; limitations: string[];
        example: object; deterministic: boolean; replay: boolean;
      }>;
      types: Record<string, Record<string, Field>>;
      validate(data: Dataset): number;
      column(data: Dataset, name: string): number[];
      subset(data: Dataset, indices: number[]): Dataset;
      update(m: { mean: number; m2: number }, x: number, n: number): void;
      moments(values: number[], indices?: number[]): { mean: number; m2: number };
      readonly reservoirSize: number;
      slot(n: number, random: () => number): number;
      record(moments: { mean: number; m2: number }, reservoir: Float64Array, slot: number, value: number, n: number): void;
      histogram(counts: Float64Array, spec: { min: number; max: number; bins: number }, value: number): void;
      quantile(sorted: ArrayLike<number>, p: number): number;
      normalQuantile(p: number): number;
      validateExpression(expr: StatisticalExpression, limit: number, visit: (ref: string) => void): number;
      expression(expr: StatisticalExpression, resolve: (ref: string) => number): number;
    };
    operator(op: string): (x: number, y: number) => number;
    validateDistribution(d: Distribution): void;
    sample(d: Distribution, random: () => number): number;
    pipeline(config: PipelineConfig): { model: string; config: PipelineConfig };
    pipeline(config: WorkflowConfig): { model: string; config: WorkflowConfig };
    agents(config: AgentsConfig): { model: string; config: AgentsConfig };
    dynamics(config: DynamicsConfig): { model: string; config: DynamicsConfig };
    population(config: PopulationConfig): { model: string; config: PopulationConfig };
    inference(config: InferenceConfig): { model: string; config: InferenceConfig };
    bayes(config: BayesConfig): { model: string; config: BayesConfig };
    regression(config: RegressionConfig): { model: string; config: RegressionConfig };
    causal(config: CausalConfig): { model: string; config: CausalConfig };
    monteCarlo(config: MonteCarloConfig): { model: string; config: MonteCarloConfig };
    /** Declare a worker-backed 1D finite-volume model for create() or attach(). */
    pde1d(config: Pde1dConfig): { model: string; config: Pde1dConfig };
    /** Declare a mean-field Gaussian variational inference worker; estimators share draws each step. */
    variational(config: VariationalConfig): { model: string; config: VariationalConfig };
    create<S = any>(opts: CreateOptions): Handle<S>;
    /** Wraps slide.enter/leave so the slide's simulators start on enter and are closed (then terminated) on leave. */
    attach<T extends Slide>(slide: T, spec: AttachSpec): T & { sims: Group };
    closeAll(o?: { timeout?: number }): Promise<void>;
    diagnostics(): any;
    find(locator: string): any;
    goto(locator: string): Promise<any>;
    instrument(on?: boolean): boolean;
    /** Loads knobs.js from beside sim.js once and resolves with window.CracktroKnobs. */
    knobs(): Promise<Knobs.API>;
    /** Valid `inputs.x.control` hints per input kind. */
    CONTROLS: Record<"RANGE" | "TOGGLE" | "CHOICE" | "TRIGGER", string[]>;
    [key: string]: any;
  }
}

/** Fixed-step 2D motion (engine/physics2d.js). See simulator.md, "2D physics". */
declare namespace CracktroDeck.Physics2D {
  interface Body {
    x: number; y: number; vx: number; vy: number; ax: number; ay: number;
    /** Zero for a point that ignores circle collisions but can still be linked. */
    radius: number;
    /** Prescribed motion, unaffected by gravity, walls or other bodies. */
    kinematic: boolean;
  }
  interface Joint {
    /** Distinct body indices. At least one endpoint must be free. */
    a: number; b: number;
    /** Defaults to the initial center distance or weighted rope length. */
    length?: number;
  }
  interface Anchor { x: number; y: number }
  interface Pulley extends Joint {
    anchorA: Anchor; anchorB: Anchor;
    /** distanceA + ratio * distanceB = length. Defaults to 1. */
    ratio?: number;
  }
  interface Config {
    bodies: Partial<Body>[];
    joints?: Joint[]; pulleys?: Pulley[];
    width?: number; height?: number; gravityX?: number; gravityY?: number; restitution?: number;
  }
  interface State { bodies: Body[] }
  interface World extends State {
    joints: Required<Joint>[]; pulleys: Required<Pulley>[];
    width?: number; height?: number; gravityX: number; gravityY: number; restitution: number;
  }
  type Law = "dt" | "position" | "velocity" | "clearance" | "rebound" | "closing" | "impulse" | "correction" | "shift" | "rope" | "project";
  interface API {
    /** Lean definition name and matching formula for CracktroDeck.math or explain. */
    laws: Record<Law, { lean: string; math: string }>;
    clearance(height: number, y: number, radius: number): number;
    createWorld(config: Config): World;
    /** Advance in place by 1/60 second. */
    step(world: World): void;
  }
}

/** Hardware-style simulator controls (engine/knobs.js, window.CracktroKnobs). See simulator.md, "Knob control kit". */
declare namespace CracktroDeck.Knobs {
  type Icon = "sun" | "moon" | "reset" | "play" | "pause" | "bolt";
  interface Control<V = any> {
    el: HTMLElement;
    readonly value: V;
    /** The value double-click and a panel's RESET restore. */
    default: V;
    /** Sets the value; `silent` repaints without notifying listeners. */
    set(v: V, o?: { silent?: boolean }): Control<V>;
    /** Listens for user edits; returns an unsubscribe function. */
    on(fn: (v: V) => void): () => void;
    /** True while dragging or within `ms` (default 500) of a user edit. */
    editing(ms?: number): boolean;
    disable(off?: boolean): Control<V>;
    close(): void;
  }
  interface Common {
    label?: string; className?: string; unit?: string; readout?: boolean; resettable?: boolean;
    /** Set false to silence the control's mechanical sound (played through CracktroDeck.uiSound). */
    sound?: boolean;
  }
  interface RangeOptions extends Common {
    min?: number; max?: number; step?: number; value?: number; default?: number;
    format?(v: number): string;
    /** Pixels of drag for the full range (faders, and knobs with `drag: "linear"`). */
    sensitivity?: number;
  }
  interface KnobOptions extends Omit<RangeOptions, "value" | "default" | "format"> {
    /** Stepped selector: detents, with the first and last labels at the ends (`ends: false` hides them). */
    choices?: (string | { value: any; label: string })[];
    value?: any; default?: any; format?(v: any): string;
    ring?: "ticks" | "level" | "spectrum";
    ticks?: number;
    size?: "lg" | "sm";
    ends?: boolean;
    /** "angle" (default): dragging points the knob at the pointer. "linear": drag up or right turns clockwise. */
    drag?: "angle" | "linear";
    /** Set false to stop a click left or right of centre stepping one tick down or up. */
    clickStep?: boolean;
  }
  interface BandOptions extends Omit<RangeOptions, "value" | "default"> {
    value?: [number, number]; default?: [number, number];
    /** CSS image for the track (default: the visible spectrum). */
    gradient?: string;
    thumbs?: [string, string];
  }
  interface SwitchOptions extends Common {
    options?: (string | boolean | { value: any; label: string; icon?: Icon })[];
    value?: any; default?: any;
    /** Show labels beside icons. */
    labels?: boolean;
  }
  interface ButtonOptions { label?: string; icon?: Icon; value?: any; className?: string }
  interface Button extends Control { button: HTMLButtonElement; press(): void }
  interface Panel { el: HTMLElement; controls: Control[]; add(row: (Control | Element)[]): Panel; close(): void }
  interface BindOptions extends KnobOptions, Omit<SwitchOptions, keyof KnobOptions> {
    /** Overrides the descriptor's control hint. */
    as?: "knob" | "dial" | "fader" | "slider" | "switch" | "checkbox" | "select" | "button";
    /** Display labels for enum values. */
    labels?: any;
    icon?: Icon;
  }
  type Entry = string | Control | (BindOptions & { name: string }) | (BandOptions & { band: [string, string] });
  type Layout = Entry[][];
  interface SimPanelOptions { title?: string; grille?: boolean; className?: string; reset?: boolean }
  interface API {
    knob(o?: KnobOptions): Control;
    dial(o?: KnobOptions): Control<number>;
    fader(o?: RangeOptions): Control<number>;
    band(o?: BandOptions): Control<[number, number]>;
    switch(o?: SwitchOptions): Control;
    toggle(o?: SwitchOptions): Control;
    button(o?: ButtonOptions): Button;
    panel(o?: { rows?: (Control | Element)[][]; title?: string; grille?: boolean; className?: string; label?: string }): Panel;
    icon(name: Icon): SVGSVGElement;
    /** Injects the kit stylesheet (idempotent; controls call it). */
    style(): void;
    bind(handle: Sim.Handle, name: string, o?: BindOptions): Control;
    simBand(handle: Sim.Handle, names: [string, string], o?: BandOptions): Control<[number, number]>;
    simPanel(handle: Sim.Handle, layout?: Layout | null, o?: SimPanelOptions): Panel;
    ICONS: Icon[];
  }
}

/** Unified Agent Session recordings (engine/uas.js, window.CracktroUAS): parser, index and replay model. See uas-explorer.md. */
declare namespace CracktroDeck.UAS {
  type Ms = number;
  type Provenance = "recorded" | "derived" | "estimated" | "unavailable";
  interface Diagnostics {
    lines: number; malformed: number; malformedSample: { line: number; reason: string }[]; truncatedTail: boolean;
    unknownTypes: Record<string, number>; nativeTypes: Record<string, number>; formatVersion: number | null;
    warnings: string[]; untimed: number; anchored: number; outliers: number;
  }
  /** One parsed recording; parse() never throws, problems land in diagnostics. */
  interface Recording { rec: number; name: string; meta: any; events: any[]; diagnostics: Diagnostics; start: Ms; end: Ms }
  interface Session {
    id: string; kind: "run" | "phase" | "agent" | "subagent"; parent: string | null; label: string; model?: string; models?: string[];
    start: Ms; end: Ms | null; open: boolean; busy?: [Ms, Ms][];
    /** Recorded fork/join evidence only; absent when the recording does not link child and parent. */
    evidence?: { forkT?: Ms; joinT?: Ms; via?: string };
    metrics?: Record<string, number>; inclusive?: Record<string, number>;
    cost?: { exclusive?: { value: number | null; kind: Provenance; source?: string }; inclusive?: { value: number | null; kind: Provenance; source?: string } };
    children?: string[];
  }
  interface Structure {
    sessions: Session[]; capabilities: { id: string; supported: boolean; label: string }[]; counts: Record<string, number>;
    models: { id: string }[]; categories: { id: string; count: number }[]; recordings: { name: string; diagnostics: Diagnostics }[];
    events: number; duration: Ms; [key: string]: any;
  }
  type Measure = ["count"] | ["sum" | "avg" | "min" | "max", string];
  /** A bounded aggregation over one collection, answered in the worker. */
  interface Query {
    from: "events" | "calls" | "tools" | "mcp" | "network" | "security" | "safeOutputs" | "retries" | "routing" | "transitions" | "context" | "rpc" | string;
    where?: Record<string, any>; range?: [Ms, Ms]; asOf?: Ms;
    bins?: { n: number; cumulative?: boolean }; groupBy?: string | string[]; groupLimit?: number;
    measures?: Record<string, Measure>; items?: false | { limit: number; sort?: string; desc?: boolean };
  }
  interface QueryResult {
    from: string; total: number; totals: Record<string, { value: number; n: number; missing: number }>;
    bins?: { t0: Ms; t1: Ms; n: number; aggregated: true; measures: Record<string, { value: number; n: number; missing: number; cumulative?: number }> }[];
    groups?: { key: string; n: number; measures: Record<string, { value: number; n: number; missing: number }> }[];
    items?: any[]; truncated: boolean;
  }
  interface API {
    SPEC_VERSION: string; FORMAT_VERSION: number; SELF_URL?: string;
    CATEGORIES: { id: string; label: string; glyph: string }[];
    categorize(type: string): string;
    parse(input: string | any[], opts?: { name?: string; meta?: any }): Recording;
    build(recordings: { text?: string; records?: any[]; name?: string; meta?: any }[], opts?: { align?: "absolute" | "start" }): any;
    structure(trace: any): Structure;
    query(trace: any, q: Query): QueryResult;
    stateAt(trace: any, t: Ms): any;
    inspect(trace: any, ref: any): { kind: string; event: any; [key: string]: any } | null;
    descendants(trace: any, id: string): Set<string>;
    /** The cracktro.uas.v1.Replay micro-simulator definition (clock in seconds). */
    simDef(): Sim.Definition<any, any>;
    [key: string]: any;
  }
}

/** The modular UAS explorer (engine/uas-explorer.js, window.CracktroUASExplorer). See uas-explorer.md. */
declare namespace CracktroDeck.UASExplorer {
  type Ref = string;
  interface Track { id: string; on: boolean; weight: number; expanded: boolean }
  interface State {
    mode: string; split: string; session: string; compare: string[]; sel: Ref;
    filter: { text: string; cat: string; model: string; tool: string };
    tracks: Track[]; range: [number, number] | null; t: number; speed: number;
    layout: "git" | "swimlane" | "tree" | "spacetime" | "flame"; collapsed: string[]; highlight: Ref[]; dims: string[];
  }
  type SessionSelector = string | { label?: string; kind?: string; index?: number } | null;
  /** One story step: a partial state plus symbolic selectors resolved against the recording. */
  interface StoryStep {
    mode?: string; split?: string; layout?: State["layout"]; tracks?: (string | Partial<Track> & { id: string })[];
    session?: SessionSelector; compare?: SessionSelector[]; collapse?: string[]; filter?: Partial<State["filter"]>;
    highlight?: Ref[]; select?: Ref | { from: string; sort?: string; desc?: boolean; where?: Record<string, any> } | null;
    time?: number | "end" | "select"; range?: [number, number] | null; speed?: number; play?: boolean; dims?: string[];
    caption?: string;
  }
  /** Every module declares what it understands; register() rejects incomplete declarations. */
  interface Module {
    id: string; kind: "view" | "track"; label: string; glyph?: string; weight?: number;
    categories: string[]; fields: string[]; representations: string[]; interactions: string[];
    zoom: Partial<Record<"run" | "phase" | "turn" | "event", string>>; missing: string; lifecycle: string;
    available?(struct: UAS.Structure): true | string;
    query?(ctx: any): Record<string, UAS.Query | null>;
    render?(el: HTMLElement, data: Record<string, UAS.QueryResult>, ctx: any): void;
    lane?(data: Record<string, UAS.QueryResult>, ctx: any, box: { x0: number; x1: number; y: number; h: number; expanded: boolean }): string;
    describe(data: Record<string, UAS.QueryResult>, ctx: any): string;
  }
  interface Explorer {
    readonly state: State; readonly struct: UAS.Structure | null; readonly dirty: boolean;
    readonly index: number; readonly storyLength: number; readonly ready: Promise<void>;
    stats: { engineQueries: number; hits: number; [key: string]: number };
    set(patch: Partial<State> & Record<string, any>, opts?: { source?: "user" | "story" | string }): Promise<void>;
    select(ref: Ref, opts?: { seek?: boolean }): Promise<void>;
    goto(index: number): Promise<void>; next(): Promise<void>; prev(): Promise<void>; returnToStory(): Promise<void>;
    play(): Promise<void>; pause(): Promise<void>; caption(): string;
    link(): string; restore(link: string): Promise<void>;
    attach(engine: any): Promise<void>; detach(): void; close(): Promise<void>;
    on(event: "change" | "story" | "playback" | string, fn: (...args: any[]) => void): () => void;
    [key: string]: any;
  }
  interface SlideOptions {
    id: string; sources: string[]; names?: string[]; title?: string; base?: string; model?: string;
    align?: "absolute" | "start"; initial?: Partial<State> & Record<string, any>; story?: StoryStep[];
    /** Return a div for another slide's layout instead of a .slide section. */
    embed?: boolean; group?: string; notes?: string; reading?: any; header?: any; className?: string;
  }
  interface API {
    ZOOM: { id: string; min: number; label: string; reveal: string }[]; LAYOUTS: string[]; STATE_KEYS: string[];
    validate(m: any): string[]; register(m: Module): Module; unregister(id: string, kind: Module["kind"]): void;
    getModule(id: string, kind: Module["kind"]): Module | null; modules(kind?: Module["kind"]): Module[];
    defaults(): State; applyPatch(state: State, patch: any): State; normalize(state: any, struct: any): State;
    resolveStory(initial: any, steps: StoryStep[], env?: { struct?: UAS.Structure }): Promise<any[]>;
    localEngine(uas: UAS.API, recordings: any, opts?: { clock?: "manual" | "raf"; speed?: number }): any;
    simEngine(handle: Sim.Handle): any;
    Explorer: new (o: { engine?: any; initial?: any; story?: StoryStep[] }) => Explorer;
    slide(o: SlideOptions): Slide & { explorer: Explorer; ui: any };
    create(el: HTMLElement, o: { engine: any; initial?: any; story?: StoryStep[]; title?: string }): { explorer: Explorer; ui: any; ready: Promise<void>; close(): Promise<void> };
    [key: string]: any;
  }
}

declare const CracktroDeck: CracktroDeck.API;
declare namespace CracktroPlot {
  function linear(domain: readonly [number, number], range?: readonly [number, number]): {
    position(value: number): number;
    reference(value: number): { value: number; position: number };
    ticks(intervals: number): { value: number; position: number }[];
  };
}
/** Only available in a slide worker source file, not on the window. */
declare const CracktroWorker: {
  register<Args extends unknown[], Result>(handler: (...args: Args) => Result): void;
  /** Return this from the handler to transfer ownership instead of copying buffers. */
  transfer<T>(result: T, transferables: Transferable[]): T;
};

interface Window {
  /** Brand Grid engine (engine/brand-grid.js), when a deck loads it. */
  CracktroBrandGrid?: CracktroDeck.BrandGrid.API;
  CracktroSim?: CracktroDeck.Sim.API;
  CracktroPlot?: typeof CracktroPlot;
  CracktroShaders?: {
    loadShaderLayer(host: HTMLElement, source: string | URL | Parameters<CracktroDeck.API["shader"]>[1],
      options?: { signal?: AbortSignal; debug?: boolean }): Promise<{
        draw(time?: number, uniforms?: Record<string, number | readonly number[]>): void;
        tick(time: number, frame?: CracktroDeck.SlideFrame): void;
        dispose(): void;
      } | null>;
    slide(host: HTMLElement, effect: Parameters<CracktroDeck.API["shader"]>[1], options?: object):
      Required<Pick<CracktroDeck.Slide, "enter" | "leave" | "tick" | "still">>;
  };
  CracktroPhysics2D?: CracktroDeck.Physics2D.API;
  CracktroKnobs?: CracktroDeck.Knobs.API;
  CracktroMeasurements?: CracktroDeck.Measurements;
  /** UAS parser and replay model (engine/uas.js), when a slide loads it. */
  CracktroUAS?: CracktroDeck.UAS.API;
  /** UAS explorer (engine/uas-explorer.js); engine/uas-modules.js registers the built-in views and tracks. */
  CracktroUASExplorer?: CracktroDeck.UASExplorer.API;
  CracktroDeck: CracktroDeck.API;
  CracktroCaptions?: CracktroDeck.Config["captions"];
  CracktroVoice?: CracktroDeck.Config["voice"];
  CracktroImages?: { assets: readonly CracktroDeck.ImageAsset[] };
  /**
   * Namespaced diagnostic logger (debug.js beside runtime.js). The runtime loads it only when debugging is requested
   * with `?debug=<patterns>`, `localStorage.debug` or `window.DEBUG`, for example `?debug=cracktro:*,-cracktro:nav`.
   */
  CracktroDebug?: CracktroDeck.DebugFactory;
  /** Debug namespace patterns read by debug.js when `?debug=` and `localStorage.debug` are absent. */
  DEBUG?: string;
  /** The slide renderer and PDF engine (pdf.js beside runtime.js), loaded on first export or WebMCP snapshot. */
  CracktroPdf?: {
    /** Draws an element as one frame at width x height: computed styles inlined into an SVG foreignObject, canvases, fonts and images as data URLs; `skip` drops elements. */
    picture(el: Element, opts: { width: number; height: number; skip?: (el: Element) => boolean }): Promise<HTMLImageElement>;
    /** JPEG bytes of a canvas; rejects with a SecurityError where the browser taints foreignObject pictures. */
    jpeg(canvas: HTMLCanvasElement, quality?: number): Promise<Uint8Array>;
    /** PDF-ready resources for the deck's bundled web fonts. */
    pdfFonts(): Promise<{ key: string; name: string; flags: number; bbox: number[]; ascent: number; descent: number; capHeight: number; widths: number[]; length: number; data: Uint8Array }[]>;
    /** One PDF of JPEG pages, each edge to edge with an outline entry named by its title. */
    build(pages: { jpeg: Uint8Array; width: number; height: number; title?: string }[], meta?: { title?: string; fonts?: Awaited<ReturnType<NonNullable<Window["CracktroPdf"]>["pdfFonts"]>> }): Blob;
  };
}
