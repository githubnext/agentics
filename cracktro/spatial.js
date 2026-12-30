// Geometry in design-frame units. Both the live stage and the PDF compositor
// use these shots; neither advances the story.
const CracktroSpatial = (function () {
  "use strict";
  const fail = message => { throw new Error(`CracktroDeck.spatial: ${message}`); };
  const gap = .055;
  const maxFrames = 12;
  const minFrames = 4;
  const ease = t => t * t * (3 - 2 * t);
  const inFrame = ({ x, y, size, sizeY = size }) => x < 1 && y < 1 && x + size > 0 && y + sizeY > 0;

  // Keep the pan moving through a shallow pullback. Framing both panels
  // edge-to-edge would send the camera back to the overview on row changes.
  function flight(active, next, { from, to }) {
    const a = next.size / from.size, b = next.size / to.size;
    const ax = next.x + (.5 - from.x) * a, ay = next.y + (.5 - from.y) * a;
    const bx = next.x + (.5 - to.x) * b, by = next.y + (.5 - to.y) * b;
    const turning = active.spread !== next.spread;
    const span = Math.max(a, b), travel = Math.hypot(bx - ax, by - ay) / span;
    if (active === next && travel < .1) return;
    const wide = span * (turning ? 1.04 : 1.08 + Math.min(.8, .2 * travel ** 1.4));
    const out = Math.log(wide / a), into = Math.log(wide / b);
    // Give the longer zoom more of the shot instead of rushing the landing
    // when the panels have different sizes.
    const pivot = .3 + .4 * out / (out + into);
    return {
      duration: turning ? 1000 : Math.min(2400, 1150 + 300 * (out + into + travel)),
      weights(t, pan) {
        // Interpolate zoom logarithmically, as in graph tours. One camera
        // transform applies to all panels, including an interrupted flight.
        const zoom = Math.exp(t < pivot ? out * ease(1 - t / pivot) : into * ease((t - pivot) / (1 - pivot))) / wide;
        return [(1 - pan) * a * zoom, pan * b * zoom];
      },
    };
  }

  function cameraBeats(id, { anchors = {}, beats = {} }) {
    const resolved = new Map();
    const panel = [0, 0, 1, 1];
    function resolve(name) {
      if (resolved.has(name)) return resolved.get(name) || fail(`#${id}: cyclic anchor ${name}`);
      if (!Object.hasOwn(anchors, name)) fail(`#${id}: unknown anchor ${name}`);
      resolved.set(name, null);
      const { rect, parent } = anchors[name];
      if (!Array.isArray(rect) || rect.length !== 4 || !rect.every(Number.isFinite) ||
          rect[0] < 0 || rect[1] < 0 || rect[2] <= 0 || rect[3] <= 0 ||
          rect[0] + rect[2] > 1 || rect[1] + rect[3] > 1) fail(`#${id}: invalid anchor ${name}`);
      const [x, y, w, h] = parent == null ? panel : resolve(parent);
      const box = [x + w * rect[0], y + h * rect[1], w * rect[2], h * rect[3]];
      resolved.set(name, box);
      return box;
    }
    for (const name of Object.keys(anchors)) {
      if (!name || name === "spread" || name === "panel") fail(`#${id}: reserved anchor ${name}`);
      resolve(name);
    }
    return new Map(Object.entries(beats).map(([step, name]) => {
      if (!/^(0|[1-9]\d*)$/.test(step) || !Number.isSafeInteger(+step) || typeof name !== "string")
        fail(`#${id}: expected a step number and camera target`);
      return [+step, name === "spread" || name === "panel" ? name : resolve(name)];
    }));
  }

  // Balance the last spread instead of stranding a single frame. Prefer a
  // break outside a column of examples if it costs no additional spreads.
  function scenes(items, limit) {
    const result = [];
    for (let start = 0; start < items.length;) {
      const left = items.length - start, count = Math.ceil(left / limit);
      const target = start + Math.ceil(left / count);
      let end = target;
      if (items[end]?.child) {
        const earliest = items.length - (count - 1) * limit;
        for (let i = earliest; i <= start + limit; i++) {
          if (!items[i].child && (items[end].child || Math.abs(i - target) < Math.abs(end - target))) end = i;
        }
      }
      result.push(items.slice(start, end));
      start = end;
    }
    return result;
  }

  // Read down the left half, then the right. Stagger the rows on either
  // side of the gutter and give denser subjects more room within each row.
  function mosaic(items, portrait) {
    const poses = [];
    const split = items.length % 2 && items.at(-1).weight > items[0].weight
      ? Math.ceil(items.length / 2) : Math.floor(items.length / 2);
    function tile(panel, x, y, size, sizeY) {
      poses.push(portrait ? { panel, x: y, y: x, size: sizeY, sizeY: size } : { panel, x, y, size, sizeY });
    }
    function half(page, right) {
      const x = right ? .519 : .021, width = .46;
      const top = .045, height = .91, gapX = .01, gapY = .018;
      if (page.length === 1) return tile(page[0], x, top, width, height);
      if (page.length === 3) {
        const lead = page[0].weight >= page[2].weight;
        const wide = .253, narrow = width - wide - gapX;
        const start = lead ? x + wide + gapX : x;
        const h = right ? .396 : .492;
        if (lead) tile(page[0], x, top, wide, height);
        tile(page[lead ? 1 : 0], start, top, narrow, h);
        tile(page[lead ? 2 : 1], start, top + h + gapY, narrow, height - h - gapY);
        if (!lead) tile(page[2], x + narrow + gapX, top, wide, height);
        return;
      }
      const row = (panels, y, h) => {
        const accent = right === (y === top) ? panels.length - 1 : 0;
        const weights = panels.map((p, i) => 1 + Math.min(p.weight, 6) * .1 + (i === accent ? .24 : 0));
        const unit = (width - gapX * (panels.length - 1)) / weights.reduce((a, b) => a + b);
        let start = x;
        for (const [i, panel] of panels.entries()) {
          const w = weights[i] * unit;
          tile(panel, start, y, w, h);
          start += w + gapX;
        }
      };
      if (page.length === 2) return row(page, top, height);
      if (page.length === 6 && right) {
        const first = .296, middle = .26;
        row(page.slice(0, 2), top, first);
        row(page.slice(2, 4), top + first + gapY, middle);
        row(page.slice(4), top + first + middle + 2 * gapY, height - first - middle - 2 * gapY);
        return;
      }
      const cut = page.length === 6 || (page.length === 5 && right) ? 3 : 2;
      const h = right ? .38 : .508;
      row(page.slice(0, cut), top, h);
      row(page.slice(cut), top + h + gapY, height - h - gapY);
    }
    half(items.slice(0, split), false);
    half(items.slice(split), true);
    return poses;
  }

  // Try balanced rows in reading order. Score the actual uncropped thumbnail
  // area, not the page boxes: a tall panel can use extra width better than a cover.
  function arrangePages(pages, width, height, aspect, gutter) {
    const weights = pages.map(page => .45 + .55 * Math.sqrt(page.length / maxFrames));
    // Keep the short edge around 180px before allowing vertical scrolling.
    const minimum = Math.min(width, 180 * Math.max(1, aspect));
    const maxCols = Math.min(pages.length, Math.max(1, Math.floor((width + gutter) / (minimum + gutter))));
    let best, score = -1;
    for (let cols = 1; cols <= maxCols; cols++) {
      const rows = Math.ceil(pages.length / cols);
      if (cols > 1 && Math.ceil(pages.length / (cols - 1)) === rows) continue;
      const available = (height - gutter * (rows - 1)) / rows;
      const rowHeight = Math.max(minimum / aspect, Math.min(available, width / cols / aspect * 1.4));
      const boxes = [];
      let area = 0;
      for (let start = 0, r = 0; r < rows; r++) {
        const end = start + Math.ceil((pages.length - start) / (rows - r));
        const row = weights.slice(start, end);
        const total = row.reduce((a, b) => a + b, 0);
        const unit = (width - gutter * (end - start - 1)) / total;
        const widths = row.map(w => Math.min(w * unit, rowHeight * aspect * 1.4));
        let x = (width - widths.reduce((a, b) => a + b, 0) - gutter * (widths.length - 1)) / 2;
        for (const w of widths) {
          boxes.push({ x, y: r * (rowHeight + gutter), width: w, height: rowHeight });
          for (const tile of pages[start]) area += Math.min(tile.width * w, tile.height * rowHeight * aspect) ** 2;
          start++;
          x += w + gutter;
        }
      }
      const used = rows * rowHeight + (rows - 1) * gutter;
      const value = area * Math.min(1, height / used) ** 2;
      if (value > score) { best = boxes; score = value; }
    }
    let row = -1, top = 0, rowHeight = 0;
    return best.map((box, i) => {
      if (box.y !== row) {
        if (row >= 0) top += rowHeight + gutter;
        row = box.y;
        rowHeight = 0;
      }
      const page = pages[i];
      // Below this height at least one thumbnail would start losing width.
      const height = Math.min(box.height, box.width / aspect * Math.max(...page.map(tile => tile.width / tile.height)));
      rowHeight = Math.max(rowHeight, height);
      const tiles = page.map(tile => {
        const w = tile.width * box.width, h = tile.height * height;
        const width = Math.min(w, h * aspect), fittedHeight = width / aspect;
        return {
          x: tile.x * box.width + (w - width) / 2,
          y: tile.y * height + (h - fittedHeight) / 2,
          width, height: fittedHeight,
        };
      });
      return { ...box, y: top, height, tiles };
    });
  }

  function automatic(items, portrait) {
    if (items.length === 1) return [[0, 0, 1]];
    if (items.length >= minFrames) {
      // The focused slide returns to the deck's native aspect.
      return mosaic(items, portrait).map(({ x, y, size, sizeY }) => {
        const side = Math.min(size, sizeY);
        return [x + (size - side) / 2, y + (sizeY - side) / 2, side];
      });
    }
    const hero = items.reduce((a, b) => a.weight >= b.weight ? a : b);
    const small = (1 - gap) / 2;
    let boxes;
    if (items.length === 2) {
      const ratio = hero.comparison ? 1 : .76;
      boxes = hero === items[0] ? [[0, 0, 1], [1 + gap, 1 - ratio, ratio]]
        : [[0, 0, ratio], [ratio + gap, 0, 1]];
    } else if (hero === items[0]) {
      boxes = [[0, 0, 1], [1 + gap, 0, small], [1 + gap, small + gap, small]];
    } else if (hero === items[2]) {
      boxes = [[0, 0, small], [0, small + gap, small], [small + gap, 0, 1]];
    } else {
      boxes = [[0, 0, small], [small + gap, 0, 1], [1 + small + gap * 2, 1 - small, small]];
    }
    return portrait ? boxes.map(([x, y, size]) => [y, x, size]) : boxes;
  }

  // Pair short bands first, then tuck any remaining orphan into a neighbor.
  function mergeBands(runs, shortOnly) {
    const result = [];
    for (const run of runs) {
      const prev = result.at(-1);
      if (!prev || run.breakBefore || prev.camera !== run.camera ||
          prev.panelsPerSpread !== run.panelsPerSpread ||
          prev.items.length + run.items.length > run.panelsPerSpread ||
          prev.items.some(p => p.box != null) || run.items.some(p => p.box != null)) {
        result.push(run);
        continue;
      }
      const left = prev.items.length < minFrames, right = run.items.length < minFrames;
      if (shortOnly ? left && right : left || right) prev.items.push(...run.items);
      else result.push(run);
    }
    return result;
  }

  function compose(story, options = {}, aspect = 16 / 9) {
    if (options.recipe != null && options.recipe !== "graphic-novel") fail("unknown recipe");
    if (options.composition != null && !["automatic", "authored"].includes(options.composition)) fail("unknown composition");
    const panels = new Map(), runs = [];
    for (const [index, item] of story.entries()) {
      const { id, group, band, interactive, dense, motif } = item;
      const spec = { ...options.panels?.[id], ...item.spatial };
      let run = runs.at(-1);
      if (!run || run.band !== band || spec.breakBefore) {
        const { camera = "cinematic", panelsPerSpread = maxFrames } = { ...options, ...options.bands?.[group] };
        if (!["cut", "cinematic"].includes(camera)) fail(`invalid camera for ${group}`);
        if (!Number.isInteger(panelsPerSpread) || panelsPerSpread < 1 || panelsPerSpread > maxFrames)
          fail(`expected panelsPerSpread from 1 to ${maxFrames} for ${group}`);
        run = { band, camera, panelsPerSpread, breakBefore: spec.breakBefore, items: [] };
        runs.push(run);
      }
      const establishing = item.header || item.establishing;
      const comparison = motif === "split";
      const panel = {
        id, group, index, motif, child: item.child, box: spec.box, beats: cameraBeats(id, spec),
        weight: (establishing ? 5 : 0) + (interactive ? 4 : 0) + (comparison ? 2 : 0) + (dense ? 1 : 0),
        comparison, focus: interactive ? .91 : dense ? .85 : establishing ? .65 : .74,
      };
      panels.set(id, panel);
      run.items.push(panel);
    }
    for (const id of Object.keys(options.panels || {})) if (!panels.has(id)) fail(`unknown slide #${id}`);
    const groups = options.composition === "authored" ? runs : mergeBands(mergeBands(runs, true), false);
    for (const run of groups) for (const items of scenes(run.items, run.panelsPerSpread)) {
      const spread = { band: run.band, camera: run.camera, portrait: aspect < 1, items };
      const boxes = automatic(items, aspect < 1);
      for (const [i, panel] of items.entries()) {
        const box = panel.box ?? boxes[i];
        if (!Array.isArray(box) || box.length !== 3 || !box.every(Number.isFinite) || box[2] <= 0)
          fail(`#${panel.id}: expected [x, y, positive scale]`);
        const [x, y, size] = box;
        if (items.slice(0, i).some(p => x < p.x + p.size && x + size > p.x && y < p.y + p.size && y + size > p.y))
          fail(`#${panel.id}: overlapping panels`);
        Object.assign(panel, { spread, x, y, size });
      }
    }
    return panels;
  }

  function shot(panel, step, overview, visible, fullPanel = false) {
    const items = panel.spread.items.filter(p => visible(p.index));
    if (overview && items.length === 1 && !panel.box)
      return [{ panel, x: .08, y: .07, size: .84 }];
    // The overview can reframe individual parts to fill the page. Focused
    // scenes and authored boxes always keep their original aspect ratio.
    if (overview && items.length > 1 && items.every(p => !p.box)) return mosaic(items, panel.spread.portrait);
    const left = Math.min(...items.map(p => p.x)), top = Math.min(...items.map(p => p.y));
    const width = Math.max(...items.map(p => p.x + p.size)) - left;
    const height = Math.max(...items.map(p => p.y + p.size)) - top;
    const target = overview ? "spread" : panel.beats.get(step);
    let scale, x, y;
    if (target === "spread") {
      scale = .91 / Math.max(width, height);
      x = .5 - (left + width / 2) * scale;
      y = .49 - (top + height / 2) * scale;
    } else if (Array.isArray(target)) {
      const [u, v, w, h] = target;
      scale = Math.min(5, .91 / Math.max(w, h)) / panel.size;
      x = .5 - (panel.x + panel.size * (u + w / 2)) * scale;
      y = .5 - (panel.y + panel.size * (v + h / 2)) * scale;
    } else if (fullPanel) {
      scale = 1 / panel.size;
      x = -panel.x * scale;
      y = -panel.y * scale;
    } else {
      const focus = items.length === 1 || target === "panel" ? .9 : panel.focus;
      scale = focus / panel.size;
      // Keep the whole active panel in frame, using the free space to show its neighbours.
      const offset = (d, span) => span <= panel.size ? (1 - focus) / 2 : .04 + (1 - focus - .08) * d / (span - panel.size);
      x = offset(panel.x - left, width) - panel.x * scale;
      y = offset(panel.y - top, height) - panel.y * scale;
    }
    return items.map(p => fullPanel && p === panel
      ? { panel: p, x: 0, y: 0, size: 1 }
      : { panel: p, x: x + p.x * scale, y: y + p.y * scale, size: p.size * scale });
  }

  const visual = ':is([data-cr-preview="visual"],[data-cr-preview=""])';
  const loadingArt = el => [...el.querySelectorAll("img")].filter(img => !img.complete && img.closest(visual));
  const css = `@media screen {
    .stage[data-overview] ~ :is(.cr-dots, .cr-stp, .cr-arrows, .cr-vnb) { display: none !important; }
    .stage[data-layout="spatial"] { overflow: clip; isolation: isolate; }
    .stage[data-layout="spatial"] > .slide:not([data-cr-frame],.cr-bib-page) { visibility: hidden !important; clip-path: inset(50%) !important; }
    .stage > .slide[data-cr-frame] { visibility: inherit !important; clip-path: inset(0) !important;
      transform-origin: 0 0 !important; transform: var(--cr-shot, none) !important; transition: none !important; }
    [data-cr-frame]:not([data-cr-panel]) { pointer-events: none !important; }
    [data-cr-frame]:has(> .cr-spatial-thumbnail) > h2 { display: none; }
    .cr-spatial-thumbnail { position: absolute; inset: 0; height: var(--cr-height); transform-origin: top left;
      transform: scaleY(var(--cr-scale)); }
    .cr-spatial-thumbnail img { display: block; width: 100%; height: 100%; object-fit: contain; }
    .cr-spatial-handoff { position: absolute; inset: 0; transform-origin: 0 0; pointer-events: none;
      overflow: hidden; z-index: 2; }
    .stage[data-cr-full-panel] > :is(.cr-spatial-mat, [data-cr-frame]:not([data-cr-panel],[data-cr-capture])) {
      visibility: hidden !important;
    }
    /* Window-sized viewers sit behind the stage. Keep only the live slide's overlays above them;
       the spread uses its own previews instead, without resizing or remounting the viewer. */
    :is(.cg-screen, .cr-repotown-backdrop):has(+ .stage[data-overview]) { visibility: hidden; }
    :is(.cg-screen, .cr-repotown-backdrop) + .stage:not([data-overview]) > :is(.cr-spatial-mat, [data-cr-frame]:not([data-cr-panel],[data-cr-capture])) {
      visibility: hidden !important;
    }
    [data-cr-reframe] [data-cr-part] { transform-origin: 0 0 !important; transform-box: border-box !important;
      translate: var(--cr-shift) !important; scale: var(--cr-scale) !important; transition: none !important; }
    [data-cr-reframe] :is([data-cr-part], [data-cr-branch]) { opacity: 1 !important; }
    .cr-checkpoint[data-cr-reframe] > h2[hidden] { display: block !important; }
    [data-cr-reframe] [data-cr-wrap] { box-sizing: border-box !important; width: var(--cr-wrap) !important;
      height: var(--cr-height) !important; overflow: visible !important; text-wrap: balance !important; }
    [data-cr-reframe] [data-cr-part="title"] .ch { opacity: 1 !important; transform: none !important; filter: none !important; }
    [data-cr-reframe] [data-cr-crop] { clip-path: var(--cr-crop) !important; }
    [data-cr-reframe] [data-cr-detail],
    [data-cr-reframe] :is(img,image,[data-ct-image]):not(${visual},${visual} *) { opacity: var(--cr-detail) !important; transition: none !important; }
    [data-cr-reframe] [data-cr-branch] { overflow: visible !important; background: transparent !important;
      border-color: transparent !important; box-shadow: none !important; }
    .cr-spatial-mat { position: absolute; inset: 0; pointer-events: none; transform-origin: 0 0;
      opacity: var(--cr-framing, 1);
      background: radial-gradient(ellipse at 65% 66%, color-mix(in srgb, var(--accent) 12%, var(--paper)), var(--paper) 78%);
      box-shadow: 0 0 0 4px var(--stroke), 12px 14px 0 #0005; }
    .cr-spatial-mat:empty::before { content: attr(data-folio); position: absolute; bottom: 100%; left: 0;
      background: var(--stroke); color: var(--paper); padding: .1em .52em; font: 800 var(--folio)/1 var(--mono, monospace); }
    .cr-spatial-mat:has(.cr-spatial-preview) { box-shadow: 0 0 0 5px color-mix(in srgb, var(--stroke) 25%, var(--paper)); }
    .cr-spatial-mat:has([aria-current="true"]) {
      box-shadow: 0 0 0 5px var(--paper), 0 0 0 19px var(--stroke), 0 0 0 23px var(--paper); }
    .cr-spatial-preview { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0;
      border: 0; cursor: pointer; pointer-events: auto; overflow: hidden; background: transparent; }
    .cr-spatial-preview:is(:hover,:focus-visible)::after { content: ""; position: absolute; inset: 0;
      border: 12px solid var(--stroke); box-shadow: inset 0 0 0 10px var(--paper); }
  }
  @media print { .cr-spatial-mat { display: none; } }`;

  function create({ slides, width, height, stage, toolbar, reading, spatial, theme, previewElement, releasePreview, thumbnailFor, disposePreview, heading, locked, select }) {
    const metadata = s => locked(s) ? undefined : reading?.[s.id];
    const panels = compose(slides.map(s => {
      const meta = metadata(s);
      return {
        id: s.id, group: s.group, band: s.band, header: s.header, child: !!s.parent, spatial: s.spatial,
        motif: meta?.preview?.motif, establishing: meta?.preview?.establishing,
        dense: meta?.preview?.dense ?? (!meta && s.el.textContent.length > 420),
        interactive: meta?.preview ? !!meta.preview.interactive :
          !!(s.stepNav || s.onKey || s.sims || s.graph?.sim || s.el.querySelector("input,select,textarea,canvas,iframe,[contenteditable],[role=slider]")),
      };
    }), spatial, width / height);
    const style = document.createElement("style");
    style.textContent = css;
    const mounted = new Map();
    // Retain only geometry for culled neighbors, so a reverse zoom or pan can
    // start at the last painted camera position without retaining draft DOM.
    let culled = new Map();
    let active, motion, parked, framing = 1;
    function resumeGraphics() {
      if (!parked) return;
      const el = parked;
      parked = null;
      el.removeAttribute("data-cr-graphics-parked");
      if (el.classList.contains("active")) el.dispatchEvent(new Event("cracktro:resume-graphics"));
    }
    const paper = p => `rgb(${theme(p.group).base.join(",")})`;
    const stroke = (p, current) => current ? theme(p.group).accent[0] : theme(p.group).light ? "#24292f" : "#f0f6fc";
    const folio = p => String(p.index + 1).padStart(2, "0");
    function preview(p) {
      const s = slides[p.index], meta = metadata(s), design = meta?.preview;
      const title = design?.headline || meta?.heading || heading(s) || p.id;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "cr-spatial-preview";
      button.dataset.preview = p.id;
      const caption = design?.caption;
      button.setAttribute("aria-label", `Open slide ${p.index + 1}: ${title}${caption ? `. ${caption}` : ""}`);
      button.onclick = () => select(p.index);
      return button;
    }
    // Fit the actual lines, not the full-width heading box. Try a few balanced
    // wraps for tall cells, holding the original row height for the other parts.
    function fitTitle(node, box, sx, sy, aspect) {
      const range = document.createRange();
      range.selectNodeContents(node);
      const text = range.getBoundingClientRect();
      if (!text.width || !text.height) return { ink: box };
      const native = box.width * sx;
      const score = r => Math.max(r.width * sx, r.height * sy * aspect);
      let ink = text, wrap;
      if (text.width * sx > text.height * sy * aspect * 1.25 && getComputedStyle(node).display === "block") {
        const ideal = Math.sqrt(text.width * sx * text.height * sy * aspect);
        node.dataset.crWrap = "";
        node.style.setProperty("--cr-height", `${box.height * sy}px`);
        for (const factor of [1.25, 1, .8]) {
          const w = Math.ceil(ideal * factor);
          if (w >= native) continue;
          node.style.setProperty("--cr-wrap", `${w}px`);
          const candidate = range.getBoundingClientRect();
          if (score(candidate) < score(ink) * .98) {
            ink = candidate;
            wrap = w;
          }
        }
        if (wrap) node.style.setProperty("--cr-wrap", `${wrap}px`);
        else delete node.dataset.crWrap;
      }
      return { ink, wrap, native };
    }

    // Measure before the flight, never in the camera loop. Parts stay under
    // their original ancestors (scoped CSS, SVG definitions, events and state).
    function measure(el, panel, ratio) {
      const thumbnail = el.querySelector(":scope > .cr-spatial-thumbnail");
      if (thumbnail) return { thumbnail, parts: [], branches: [], details: [] };
      const root = el.getBoundingClientRect();
      const sx = width / root.width, sy = height / root.height;
      const title = el.querySelector('[data-cr-preview="title"]') ?? el.querySelector("h1,h2,h3");
      const separate = node => !title || (!title.contains(node) && !node.contains(title));
      let visuals = [...el.querySelectorAll(visual)];
      if (visuals.some(node => !separate(node) || visuals.some(v => v !== node && v.contains(node))))
        fail(`#${panel.id}: preview parts must not contain each other`);
      if (!visuals.length) {
        const largest = selector => {
          let best, area = 0;
          for (const node of el.querySelectorAll(selector)) {
            if (!separate(node) || node.closest("[hidden],.cr-reveal-future,.cr-ink,[data-ct-image]") ||
                node.matches("svg:empty") || node.querySelector("[data-ct-image]")) continue;
            const rect = node.getBoundingClientRect();
            if (rect.width * sx < 64 || rect.height * sy < 32 || rect.width * rect.height <= area) continue;
            if (getComputedStyle(node).opacity === "0") continue;
            best = node;
            area = rect.width * rect.height;
          }
          return best;
        };
        const subject = largest('.bh-map,figure,[data-cr-chart],svg,canvas,[role="img"]:not(img,:empty)') ??
          largest(":scope > :is(div,main,section,article,ul,ol,table,pre,p,blockquote):not(.kicker,.cr-proto,.cr-xbadge)");
        if (subject) visuals = [subject];
      }
      const top = !title ? .04 : ratio > 1.55 || panel.motif === "burst" ? .355 : .30;
      const parts = [], branches = new Set(), details = [];
      el.dataset.crReframe = "";
      for (const node of title ? [title, ...visuals] : visuals) {
        const isTitle = node === title;
        node.dataset.crPart = isTitle ? "title" : "visual";
        let box = node.getBoundingClientRect();
        if (!box.width || !box.height) {
          delete node.dataset.crPart;
          continue;
        }
        const rect = node.getAttribute("data-cr-preview-rect")?.split(" ").map(Number);
        const focus = node.getAttribute("data-cr-preview-focus")?.split(" ").map(Number);
        const part = { node, rect, title: isTitle, focus };
        let ink = box;
        if (isTitle || (!focus && node.matches("h1,h2,h3"))) {
          const [, , w, h] = rect ?? (isTitle ? [.05, .025, .90, visuals.length ? top - .05 : .95]
            : [.04, top, .92, (.96 - top) / visuals.length]);
          const fit = fitTitle(node, box, sx, sy, width * w / (height * ratio * h));
          ink = fit.ink;
          part.wrap = fit.wrap;
          part.native = fit.native;
          if (fit.wrap) box = node.getBoundingClientRect();
        }
        const x = (box.left - root.left) * sx, y = (box.top - root.top) * sy;
        parts.push({ ...part, x, y, w: ink.width * sx, h: ink.height * sy,
          dx: (ink.left - box.left) * sx, dy: (ink.top - box.top) * sy });
        for (let ancestor = node.parentElement; ancestor && ancestor !== el; ancestor = ancestor.parentElement)
          branches.add(ancestor);
      }
      if (parts.length) for (const branch of [el, ...branches]) {
        for (const child of branch.children)
          if (!branches.has(child) && !parts.some(p => p.node === child)) details.push(child);
      }
      for (const node of branches) node.dataset.crBranch = "";
      for (const node of details) node.dataset.crDetail = "";
      return { parts, branches, details, top };
    }
    function resetParts(entry) {
      const { el, parts, branches, details } = entry;
      delete el.dataset.crReframe;
      el.style.removeProperty("--cr-detail");
      for (const { node } of parts) {
        delete node.dataset.crPart;
        delete node.dataset.crWrap;
        delete node.dataset.crCrop;
        for (const key of ["shift", "scale", "wrap", "height", "crop"]) node.style.removeProperty(`--cr-${key}`);
      }
      for (const node of branches) delete node.dataset.crBranch;
      for (const node of details) delete node.dataset.crDetail;
    }
    function reframe(entry, ratio, live) {
      const { el, parts, panel } = entry;
      const picture = entry.thumbnail ?? entry.cover;
      if (picture) {
        picture.style.setProperty("--cr-height", `${ratio * 100}%`);
        picture.style.setProperty("--cr-scale", String(1 / ratio));
        if (entry.thumbnail) return;
      }
      el.toggleAttribute("data-cr-reframe", live < 1);
      if (live === 1) return;
      el.style.setProperty("--cr-detail", String(live));
      const title = parts[0]?.title, count = parts.length - Number(!!title);
      const split = panel.motif === "split" && ratio < 1.25;
      const top = title ? entry.top : .04;
      let i = 0;
      for (const part of parts) {
        const { node, x, y, w, h, dx, dy } = part;
        let rect = part.rect;
        if (part.title) rect ??= [.05, .025, .90, count ? top - .05 : .95];
        else {
          rect ??= split ? [.04 + i * .92 / count, top, .9 / count, .96 - top]
            : [.04, top + i * (.96 - top) / count, .92, (.96 - top) / count];
          i++;
        }
        const [left, up, rw, rh] = rect;
        // Cancel the aperture's non-uniform scale. Text and graphics retain
        // their proportions even halfway between a portrait cell and a slide.
        const [u, v, fw, fh] = part.focus ?? [0, 0, 1, 1];
        const fitX = width * rw / (w * fw), fitY = height * ratio * rh / (h * fh);
        let zoom = Math.min(fitX, fitY);
        // A panorama squeezed into a tall tile reads as a thin stripe. Punch
        // in on its subject, clipping only the graphic, never the headline.
        if (!part.title && !part.focus && !part.rect && !node.hasAttribute("data-cr-preview") &&
            node.matches('svg,canvas,[role="img"],[data-cr-chart]'))
          zoom = Math.min(zoom * 2.6, Math.max(fitX, fitY));
        const scale = mix(zoom, 1, live);
        const fx = u + fw / 2, fy = v + fh / 2;
        const tx = width * (left + rw / 2) - x - (dx + w * fx) * zoom;
        const ty = height * (up + rh / 2) - y - (dy + h * fy) * zoom / ratio;
        if (part.wrap) node.style.setProperty("--cr-wrap", `${mix(part.wrap, part.native, live)}px`);
        if (!part.title) {
          const halfX = width * rw / (2 * zoom * w), halfY = height * ratio * rh / (2 * zoom * h);
          const crop = [fy - halfY, 1 - fx - halfX, 1 - fy - halfY, fx - halfX];
          const clipped = crop.some(v => v > .001);
          node.toggleAttribute("data-cr-crop", clipped);
          if (clipped) node.style.setProperty("--cr-crop", `inset(${crop.map(v => `${Math.max(0, v) * 100 * (1 - live)}%`).join(" ")})`);
        }
        node.style.setProperty("--cr-shift", `${tx * (1 - live)}px ${ty * (1 - live)}px`);
        node.style.setProperty("--cr-scale", `${scale} ${scale / ratio}`);
      }
    }
    function mount(p, ratio, pixels) {
      const previous = mounted.get(p);
      if (previous?.el === slides[p.index].el) {
        const picture = previous.thumbnail ?? previous.cover;
        if (picture) for (const node of picture.children) node.sizes = `${Math.ceil(pixels)}px`;
        return previous;
      }
      // Promotion replaces a thumbnail shell with the actual live element.
      if (previous) drop(p);
      const el = previewElement(p.index, pixels), mat = document.createElement("div");
      mat.className = "cr-spatial-mat";
      mat.dataset.folio = folio(p);
      stage.insertBefore(mat, el);
      el.dataset.crFrame = p.id;
      const entry = { mat, panel: p, el, inert: el.inert, parts: [], branches: [], details: [], cover: previous?.thumbnail };
      mounted.set(p, entry);
      try {
        // Return window-sized artwork to the slide before measuring, including for exports.
        el.dispatchEvent(new Event("cracktro:spatial-frame"));
        Object.assign(entry, measure(el, p, ratio));
      } catch (error) {
        drop(p);
        throw error;
      }
      return entry;
    }
    function drop(p) {
      const entry = mounted.get(p);
      resetParts(entry);
      entry.el.inert = entry.inert;
      delete entry.el.dataset.crPanel;
      delete entry.el.dataset.crFrame;
      entry.el.style.removeProperty("--cr-shot");
      entry.el.dispatchEvent(new Event("cracktro:spatial-frame"));
      releasePreview(p.index);
      entry.handoff?.remove();
      entry.mat.remove();
      mounted.delete(p);
    }
    function move(entry, { x, y, size, sizeY = size, live }) {
      entry.position = { x, y, size, sizeY, live };
      const transform = `translate(${x * width}px,${y * height}px) scale(${size},${sizeY})`;
      entry.mat.style.transform = transform;
      entry.el.style.setProperty("--cr-shot", transform);
      reframe(entry, sizeY / size, live);
      if (entry.handoff) {
        if (live === 1 && entry.el.hasAttribute("data-cr-panel")) {
          entry.handoff.remove();
          entry.handoff = entry.cover = null;
        } else {
          entry.handoff.style.transform = transform;
          entry.handoff.style.opacity = String(1 - live);
        }
      }
    }
    // Font, skin and intrinsic image size changes invalidate measurements, not the camera path.
    function refit() {
      for (const [p, entry] of mounted) {
        const { el, cell, position } = entry;
        if (!position || !el.getClientRects().length) continue;
        resetParts(entry);
        Object.assign(entry, measure(el, p, (cell.sizeY ?? cell.size) / cell.size));
        reframe(entry, position.sizeY / position.size, position.live);
      }
    }
    const mix = (a, b, k) => a + (b - a) * k;
    function frame(now, reduced) {
      if (!motion) return;
      const t = reduced ? 1 : Math.min(1, Math.max(0, (now - motion.start) / (motion.camera?.duration ?? 880)));
      const k = ease(t);
      framing = mix(motion.framing, Number(!motion.full), k);
      stage.style.setProperty("--cr-framing", String(framing));
      const [a, b] = t > 0 && t < 1 && motion.camera ? motion.camera.weights(t, k) : [1 - k, k];
      const offset = (1 - a - b) / 2;
      for (const [p, { from, to, leaving }] of motion.paths) {
        if (t === 1 && (leaving || culled.has(p))) {
          if (mounted.has(p)) drop(p);
          if (!leaving) culled.set(p, to);
          continue;
        }
        const position = t === 1 ? to : {
          x: offset + a * from.x + b * to.x, y: offset + a * from.y + b * to.y,
          size: a * from.size + b * to.size, sizeY: a * from.sizeY + b * to.sizeY,
          live: mix(from.live, to.live, k),
        };
        // An intermediate panel can cross the viewport during a long pan.
        // Only build it if the actual camera path brings it on stage.
        if (!mounted.has(p) && !inFrame(position)) {
          culled.set(p, position);
          continue;
        }
        move(mounted.get(p) ?? motion.prepare(p, to), position);
      }
      if (t === 1) {
        stage.toggleAttribute("data-cr-full-panel", motion.full);
        const owner = motion.park;
        motion = null;
        if (owner && parked !== owner) {
          parked = owner;
          owner.setAttribute("data-cr-graphics-parked", "");
          owner.dispatchEvent(new Event("cracktro:suspend-graphics"));
        }
      }
    }
    function mapPages() {
      const pages = [];
      for (const p of panels.values()) {
        if (p !== p.spread.items[0]) continue;
        pages.push(shot(p, 0, true, () => true).map(({ panel, x, y, size, sizeY = size }) =>
          ({ index: panel.index, x, y, width: size, height: sizeY })));
      }
      return pages;
    }
    function first(id, visible) {
      return panels.get(id).spread.items.find(p => visible(p.index))?.index ?? -1;
    }
    function adjacent(id, direction, visible) {
      const items = panels.get(id).spread.items;
      const edge = direction > 0 ? items.at(-1) : items[0];
      for (let i = edge.index + direction; slides[i]; i += direction)
        if (visible(i)) return i;
      return -1;
    }
    // Use the letterbox first, then shift or shrink both halves clear of the dock.
    function fitPage(cells) {
      const dock = toolbar.getBoundingClientRect();
      const rect = stage.getBoundingClientRect();
      if (!dock.height || !rect.height) return cells;
      const bottom = (dock.top - 6 - rect.top) / rect.height;
      const end = Math.max(...cells.map(p => p.y + (p.sizeY ?? p.size)));
      if (end <= bottom) return cells;
      const top = Math.min(...cells.map(p => p.y));
      const scale = Math.min(1, Math.max(.1, (bottom - .015) / (end - top)));
      return cells.map(({ panel, x, y, size, sizeY = size }) => ({
        panel, x: .5 + (x - .5) * scale, y: bottom + (y - end) * scale, size: size * scale, sizeY: sizeY * scale,
      }));
    }
    function show(id, step, overview, visible, immediate, browse) {
      const current = panels.get(id);
      const next = overview && browse >= 0 && visible(browse) ? panels.get(slides[browse].id) : current;
      const spread = shot(next, step, true, visible);
      const beat = next.beats.get(step);
      const full = !overview && (beat === undefined || beat === "panel");
      const poses = overview ? fitPage(spread) : shot(next, step, false, visible, full);
      const cut = immediate || !active || next.spread.camera === "cut";
      const cull = new Map();
      const shown = new Map();
      for (const [i, pose] of poses.entries()) {
        const { panel, x, y, size, sizeY = size } = pose;
        if (!overview && panel !== next && (full || !inFrame(pose))) {
          cull.set(panel, { x, y, size, sizeY, live: 0 });
          if (cut) continue;
        }
        shown.set(panel, spread[i]);
      }
      const turning = !cut && active.spread !== next.spread;
      const tracking = !cut && !overview && !stage.hasAttribute("data-overview") &&
        (active !== next || next.beats.has(step));
      // A hidden viewer can still receive the next key before the browser blurs it.
      const followFocus = overview && (!stage.hasAttribute("data-overview") || active !== next) &&
        (stage.contains(document.activeElement) || stage.previousElementSibling?.matches(":is(.cg-screen, .cr-repotown-backdrop):focus-within"));
      stage.toggleAttribute("data-overview", overview);
      const owner = slides[current.index].el;
      if (!overview || parked !== owner) resumeGraphics();
      stage.removeAttribute("data-cr-full-panel");
      const paths = new Map();
      const axis = next.spread.band === active?.spread.band ? "x" : "y";
      const direction = next.index > active?.index ? 1 : -1;
      const shifted = (pos, d) => ({ ...pos, [axis]: pos[axis] + d * direction * 1.08 });
      const stageWidth = stage.getBoundingClientRect().width || width;
      if (!style.isConnected) document.head.append(style);
      for (const [p, entry] of mounted) {
        if (shown.has(p)) continue;
        if (cut || p.spread !== active.spread || p.spread === next.spread || !visible(p.index)) drop(p);
        else {
          entry.el.inert = true;
          delete entry.el.dataset.crPanel;
          entry.mat.inert = true;
          entry.mat.firstChild?.setAttribute("aria-current", "false");
          paths.set(p, { from: entry.position, to: { ...shifted(entry.cell, -1), sizeY: entry.cell.sizeY ?? entry.cell.size, live: 0 }, leaving: true });
        }
      }
      function prepare(p, to) {
        const cell = shown.get(p), ratio = (cell.sizeY ?? cell.size) / cell.size;
        const entry = mount(p, ratio, stageWidth * to.size);
        // Keep the decoded picture in the same camera pose while live DOM takes over.
        if (!entry.thumbnail && !entry.handoff) {
          if (!to.live) entry.cover ??= thumbnailFor(p.index, stageWidth * to.size);
          if (entry.cover) {
            entry.handoff = document.createElement("div");
            entry.handoff.className = "cr-spatial-handoff";
            const image = entry.cover.querySelector("img");
            const handoff = entry.handoff;
            const reveal = () => { handoff.style.background = paper(p); };
            if (image.naturalWidth) reveal();
            else image.addEventListener("load", reveal, { once: true });
            entry.handoff.append(entry.cover);
            stage.append(entry.handoff);
          }
        }
        if (!entry.cell) for (const img of loadingArt(entry.el)) img.addEventListener("load", refit, { once: true });
        entry.mat.inert = !!to.live;
        entry.el.inert = !to.live || entry.inert;
        if (to.live) {
          entry.el.dataset.crPanel = p.id;
          entry.mat.firstChild?.remove();
        } else {
          delete entry.el.dataset.crPanel;
          if (!entry.mat.firstChild) entry.mat.append(preview(p));
          entry.mat.firstChild.tabIndex = overview ? 0 : -1;
          entry.mat.firstChild.setAttribute("aria-current", String(p === next));
        }
        entry.cell = cell;
        entry.mat.style.setProperty("--paper", paper(p));
        entry.mat.style.setProperty("--accent", theme(p.group).accent[0]);
        entry.mat.style.setProperty("--stroke", stroke(p, p === next));
        entry.mat.style.setProperty("--folio", `${height * .03 / Math.sqrt(to.size)}px`);
        return entry;
      }
      for (const pose of poses) {
        const p = pose.panel;
        if (!shown.has(p)) continue;
        const to = { ...pose, sizeY: pose.sizeY ?? pose.size, live: Number(p === current && !overview) };
        const from = mounted.get(p)?.position ?? culled.get(p) ?? shifted(to, 1);
        const entry = !cull.has(p) || mounted.has(p) ? prepare(p, to) : null;
        if (cut || (from.x === to.x && from.y === to.y && from.size === to.size && from.sizeY === to.sizeY && from.live === to.live)) {
          if (entry && cull.has(p)) drop(p);
          else if (entry) move(entry, to);
        } else paths.set(p, { from, to });
      }
      const target = paths.get(next);
      const camera = target && (turning || tracking) ? flight(active, next, target) : null;
      culled = cull;
      active = next;
      motion = { start: performance.now(), paths, camera, full, framing, prepare, park: overview && owner };
      frame(motion.start, !paths.size);
      if (followFocus) mounted.get(next).mat.firstElementChild.focus({ preventScroll: true });
    }
    function clear() {
      motion = active = null;
      culled.clear();
      stage.removeAttribute("data-overview");
      stage.removeAttribute("data-cr-full-panel");
      stage.style.removeProperty("--cr-framing");
      framing = 1;
      for (const p of mounted.keys()) drop(p);
      style.remove();
      resumeGraphics();
    }

    // Keep the panel attached until its artwork and the capture are complete.
    async function previewPicture(lib, panel, ratio) {
      const existing = mounted.get(panel);
      const el = previewElement(panel.index);
      const detached = el !== slides[panel.index].el;
      const temporary = !style.isConnected;
      let entry;
      try {
        // Decode before attaching. Capture original artwork, never a responsive
        // thumbnail, without disturbing a mounted overview or its camera.
        await Promise.allSettled(loadingArt(el).map(async img => {
          if (img.loading !== "lazy") return img.decode();
          img.loading = "eager";
          try { await img.decode(); }
          finally { img.loading = "lazy"; }
        }));
        if (temporary) document.head.append(style);
        if (detached) stage.insertBefore(el, slides[panel.index].el);
        if (existing?.el === el) entry = existing;
        else {
          el.dataset.crFrame = panel.id;
          el.dispatchEvent(new Event("cracktro:spatial-frame"));
          entry = { el, panel, ...measure(el, panel, ratio) };
        }
        entry.el.dataset.crCapture = "";
        reframe(entry, ratio, 0);
        const artwork = [];
        el.dispatchEvent(new CustomEvent("cracktro:preview-capture", {
          bubbles: true, detail: { waitUntil: promise => artwork.push(promise) },
        }));
        await Promise.all(artwork);
        return await lib.picture(entry.el, { width, height, skip: node => node.matches("img,image") && !node.closest(visual) });
      } finally {
        delete el.dataset.crCapture;
        if (existing && entry === existing) reframe(existing, existing.position.sizeY / existing.position.size, existing.position.live);
        else {
          if (entry) resetParts(entry);
          delete el.dataset.crFrame;
          el.dispatchEvent(new Event("cracktro:spatial-frame"));
          if (detached) {
            el.remove();
            disposePreview(el);
          }
        }
        if (temporary) style.remove();
      }
    }
    async function exportPages(format, frames, out, lib, run) {
      const pages = [], g = out.getContext("2d");
      if (!g) fail("no canvas memory for spatial pages");
      const finals = new Map(frames.map(f => [f.id, f]));
      const seen = new Set();
      for (const f of frames) {
        if (run.cancelled) break;
        const p = panels.get(f.id), spread = format === "spreads";
        if (spread && seen.has(p.spread)) continue;
        seen.add(p.spread);
        const poses = shot(p, f.step, spread, i => finals.has(slides[i].id));
        g.resetTransform();
        g.fillStyle = paper(p);
        g.fillRect(0, 0, width, height);
        for (const pose of poses) {
          if (run.cancelled) return pages;
          const { panel, x, y, size, sizeY = size } = pose;
          if (x > 1 + .01 * size || y > 1 + .01 * size || x + 1.02 * size < 0 || y + sizeY + .02 * size < 0) continue;
          const live = !spread && panel === p;
          const h = height * sizeY / size;
          const bitmap = live ? await createImageBitmap(new Blob([f.jpeg], { type: "image/jpeg" }))
            : await previewPicture(lib, panel, sizeY / size);
          try {
            g.save();
            g.translate(x * width, y * height);
            g.scale(size, size);
            if (live) {
              g.fillStyle = "#0005";
              g.fillRect(12, 14, width, height);
              g.fillStyle = stroke(panel, true);
              g.fillRect(-4, -4, width + 8, height + 8);
              g.fillRect(0, -height * .038, height * .095, height * .038);
              g.font = `bold ${height * .03}px monospace`;
              g.fillStyle = paper(panel);
              g.fillText(folio(panel), height * .012, -height * .008);
              g.drawImage(bitmap, 0, 0, width, height);
            } else {
              g.fillStyle = stroke(panel, false);
              g.globalAlpha = .25;
              g.fillRect(-5, -5, width + 10, h + 10);
              g.globalAlpha = 1;
              g.fillStyle = paper(panel);
              g.fillRect(0, 0, width, h);
              g.drawImage(bitmap, 0, 0, width, h);
            }
          } finally {
            g.restore();
            if (live) bitmap.close();
            else bitmap.src = "";
          }
        }
        const title = spread ? poses.map(({ panel }) => finals.get(panel.id).title).join(" / ") : f.title;
        pages.push({ jpeg: await lib.jpeg(out), width, height, title });
      }
      return pages;
    }
    const busy = () => !!motion;
    return { show, clear, frame, busy, refit, mapPages, arrangePages, first, adjacent, beats: id => [...panels.get(id).beats.keys()], exportPages };
  }
  return { compose, shot, arrangePages, create };
})();

globalThis.CracktroSpatial = CracktroSpatial;
export default CracktroSpatial;
