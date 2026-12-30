// Shared by the portable compiler and the browser. Resources are data, never markup or code.
const own = (value, key) => Object.hasOwn(value, key);
const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
const fail = message => { throw new Error(`cracktro: localization: ${message}`); };
const positive = value => Number.isFinite(value) && value > 0;
const placeholders = text => [...new Set([...text.matchAll(/\{([a-zA-Z]\w*)\}/g)].map(match => match[1]))].sort();

export function resourcePath(file) {
  if (typeof file !== "string" || !/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.json$/.test(file))
    fail("resource file must be a relative JSON path without traversal");
  return file;
}

/** Stable downward correction preserves columns and authored reading order. Never hides overflow. */
export function correctPositions(boxes, width, height, gap = 16) {
  const placed = [];
  for (const box of [...boxes].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const next = { ...box, x: Math.max(0, Math.min(box.x, width - box.width)), y: Math.max(0, box.y) };
    // A correction can move a box into another row; revisit obstacles until stable.
    let moved;
    do {
      moved = false;
      for (const other of placed) {
        if (next.x < other.x + other.width + gap && next.x + next.width + gap > other.x &&
            next.y < other.y + other.height + gap && next.y + next.height + gap > other.y) {
          next.y = other.y + other.height + gap;
          moved = true;
        }
      }
    } while (moved);
    placed.push(next);
  }
  return {
    boxes: placed,
    overflow: placed.filter(box => box.x + box.width > width || box.y + box.height > height).map(box => box.id),
  };
}

function estimatedHeight(text, box) {
  const units = line => Array.from(line).reduce((sum, char) =>
    sum + (/[\u2e80-\u9fff\uac00-\ud7af\uff01-\uff60]/u.test(char) ? 1 : 0.6), 0);
  const lines = text.split("\n").reduce((sum, line) => sum + Math.max(1, Math.ceil(units(line) * box.fontSize / box.width)), 0);
  return Math.max(box.height, lines * box.fontSize * box.lineHeight);
}

/** Compile complete messages and approximate per-locale geometry; actual font metrics are refined in the browser. */
export function compileLocalization(manifest, resources) {
  if (!record(manifest) || manifest.version !== 1 || !record(manifest.locales) ||
      !own(manifest.locales, manifest.defaultLocale)) fail("expected version 1, locales and a listed defaultLocale");
  const locales = Object.fromEntries(Object.entries(manifest.locales).map(([locale, spec]) => {
    try { if (Intl.getCanonicalLocales(locale)[0] !== locale) fail(`use a canonical language tag: ${locale}`); }
    catch { fail(`invalid or noncanonical language tag: ${locale}`); }
    if (!record(spec) || typeof spec.label !== "string" || !spec.label.trim() ||
        (spec.dir !== undefined && !["ltr", "rtl"].includes(spec.dir))) fail(`invalid label or dir for ${locale}`);
    resourcePath(spec.file);
    const messages = resources[locale];
    if (!own(resources, locale) || !record(messages) || Object.values(messages).some(value => typeof value !== "string"))
      fail(`${locale} resource must be a flat object of string messages`);
    return [locale, { label: spec.label, dir: spec.dir ?? "ltr", messages }];
  }));
  const sourceLocale = manifest.sourceLocale ?? manifest.defaultLocale;
  if (!own(locales, sourceLocale)) fail("sourceLocale must be a listed locale");
  if (manifest.detectBrowserLanguage !== undefined && typeof manifest.detectBrowserLanguage !== "boolean")
    fail("detectBrowserLanguage must be boolean");
  const fallback = locales[sourceLocale].messages;
  const warnings = [];
  for (const [locale, spec] of Object.entries(locales)) {
    for (const key of Object.keys(spec.messages)) if (!own(fallback, key)) fail(`${locale} has unknown message key "${key}"`);
    for (const [key, value] of Object.entries(spec.messages))
      if (placeholders(value).join(",") !== placeholders(fallback[key]).join(",")) fail(`${locale} has mismatched placeholders in "${key}"`);
    for (const key of Object.keys(fallback)) if (!own(spec.messages, key)) warnings.push(`${locale} is missing "${key}"; using ${sourceLocale}`);
    spec.messages = { ...fallback, ...spec.messages };
  }
  if (manifest.layouts !== undefined && !record(manifest.layouts)) fail("layouts must be an object");
  const layouts = Object.fromEntries(Object.entries(manifest.layouts ?? {}).map(([id, layout]) => {
    if (!record(layout) || !positive(layout.width) || !positive(layout.height) || !Array.isArray(layout.boxes) ||
        (layout.gap !== undefined && (!Number.isFinite(layout.gap) || layout.gap < 0))) fail(`invalid layout "${id}"`);
    const ids = new Set();
    const boxes = layout.boxes.map(box => {
      if (!record(box) || typeof box.id !== "string" || !box.id || ids.has(box.id) ||
          typeof box.key !== "string" || !own(fallback, box.key) ||
          ![box.x, box.y].every(n => Number.isFinite(n) && n >= 0) ||
          !positive(box.width) || !positive(box.height) || box.width > layout.width ||
          !positive(box.fontSize ?? 32) || !positive(box.lineHeight ?? 1.2)) fail(`invalid or duplicate box in "${id}"`);
      ids.add(box.id);
      return { id: box.id, key: box.key, x: box.x, y: box.y, width: box.width, height: box.height,
        fontSize: box.fontSize ?? 32, lineHeight: box.lineHeight ?? 1.2 };
    });
    const gap = layout.gap ?? 16;
    const plans = Object.fromEntries(Object.entries(locales).map(([locale, spec]) => {
      const plan = correctPositions(boxes.map(box => ({ ...box, height: estimatedHeight(spec.messages[box.key], box) })),
        layout.width, layout.height, gap);
      if (plan.overflow.length) warnings.push(`${locale} layout "${id}" may overflow: ${plan.overflow.join(", ")}`);
      return [locale, plan];
    }));
    return [id, { width: layout.width, height: layout.height, gap, boxes, plans }];
  }));
  if (manifest.sourceMatching !== undefined && typeof manifest.sourceMatching !== "boolean") fail("sourceMatching must be boolean");
  return { version: 1, defaultLocale: manifest.defaultLocale, sourceLocale,
    detectBrowserLanguage: manifest.detectBrowserLanguage ?? true, locales, layouts, warnings, sourceMatching: manifest.sourceMatching ?? false };
}

/** Match reviewed source strings, including named data placeholders; no expressions are evaluated. */
export function sourceTranslator(data, locale) {
  const messages = data.locales[data.sourceLocale ?? data.defaultLocale].messages;
  const exact = new Map(Object.entries(messages).map(([key, text]) => [text.trim(), key]));
  const patterns = Object.entries(messages).filter(([, text]) => placeholders(text).length).map(([key, text]) => {
    const names = [];
    const parts = text.trim().split(/(\{[a-zA-Z]\w*\})/g).map(part => {
      if (/^\{[a-zA-Z]\w*\}$/.test(part)) { names.push(part.slice(1, -1)); return "([\\s\\S]+?)"; }
      return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    });
    return { key, names, expression: new RegExp(`^${parts.join("")}$`), weight: text.length - names.reduce((n, name) => n + name.length + 2, 0) };
  }).sort((a, b) => b.weight - a.weight);
  const translate = (text, depth = 0) => {
    const trimmed = text.trim();
    if (!trimmed) return text;
    const key = exact.get(trimmed);
    if (key !== undefined) return text.replace(trimmed, () => data.locales[locale].messages[key].trim());
    if (depth > 4) return text;
    for (const pattern of patterns) {
      const match = pattern.expression.exec(trimmed);
      if (!match) continue;
      const values = Object.fromEntries(pattern.names.map((name, i) => [name, translate(match[i + 1], depth + 1)]));
      const value = data.locales[locale].messages[pattern.key].trim().replace(/\{([a-zA-Z]\w*)\}/g, (_, name) => values[name]);
      return text.replace(trimmed, () => value);
    }
    return text;
  };
  return translate;
}

export function syncLocalization(html, data) {
  const clean = html.replace(/<meta name="cracktro-localization" content="[^"]*">\r?\n?/g, "");
  if (!data) return clean;
  if (!/<\/head>/i.test(clean)) fail("index.html needs a head for compiled resources");
  const tag = `<meta name="cracktro-localization" content="${encodeURIComponent(JSON.stringify(data))}">\n`;
  return clean.replace(/<\/head>/i, `${tag}</head>`);
}

/** Browser entry point. The runtime imports this fixed engine module only for localized decks. */
export async function mountLocalization({ source, root, storageKey, picker = true, renderLetters, onLanguage }) {
  let data = source;
  if (typeof source === "string") {
    const url = new URL(source, location.href);
    if (url.origin !== location.origin) fail("manifest must be same-origin");
    const read = async url => {
      const response = await fetch(url, { mode: "same-origin" });
      if (!response.ok) fail(`could not load ${url}: HTTP ${response.status}`);
      return response.json();
    };
    const manifest = await read(url);
    if (!record(manifest.locales)) fail("manifest needs locales");
    const resources = Object.fromEntries(await Promise.all(Object.entries(manifest.locales).map(async ([locale, spec]) =>
      [locale, await read(new URL(resourcePath(spec.file), url))])));
    data = compileLocalization(manifest, resources);
  }
  if (!data || data.version !== 1 || !own(data.locales, data.defaultLocale)) fail("invalid compiled resources");
  for (const warning of data.warnings) console.warn(`cracktro: localization: ${warning}`);
  let locale = data.defaultLocale;
  const requested = new URLSearchParams(location.search).get("lang");
  let saved;
  try { saved = localStorage.getItem(storageKey); }
  catch (error) { console.warn("cracktro: localization: language preference unavailable", error); }
  const candidates = [requested, saved, ...(data.detectBrowserLanguage !== false ? navigator.languages ?? [] : [])].filter(Boolean);
  for (const candidate of candidates) {
    const match = Object.keys(data.locales).find(id => id.toLowerCase() === candidate.toLowerCase()) ??
      Object.keys(data.locales).find(id => id.split("-")[0].toLowerCase() === candidate.split("-")[0].toLowerCase());
    if (match) { locale = match; break; }
  }
  let frame = 0;
  let report = [];
  let reportedLayout;
  let translateSource = sourceTranslator(data, locale);
  const textBindings = new WeakMap(), attributeBindings = new WeakMap(), letterBindings = new WeakMap();
  const bind = (bindings, node, value) => {
    const old = bindings.get(node);
    if (old?.last === value && old.locale === locale) return value;
    const source = old?.last === value ? old.source : value;
    const translated = translateSource(source);
    bindings.set(node, { source, last: translated, locale });
    return translated;
  };
  const matchSource = () => {
    if (!data.sourceMatching) return;
    const headings = new Set();
    if (renderLetters) for (const el of root.querySelectorAll("h1,h2,h3")) {
      if (el.closest("[data-i18n],[data-i18n-ignore]") || !el.children.length ||
          ![...el.children].every(child => child.matches(".line") && child.querySelector(".ch"))) continue;
      const value = bind(letterBindings, el, el.textContent);
      if (el.textContent !== value) {
        const line = renderLetters(value);
        line.className = el.firstElementChild.className;
        el.replaceChildren(line);
      }
      headings.add(el);
    }
    if (renderLetters) for (const el of root.querySelectorAll(".line")) {
      if (el.closest("[data-i18n],[data-i18n-ignore]") || headings.has(el.parentElement)) continue;
      if (!el.querySelector(".ch")) continue;
      const value = bind(letterBindings, el, el.textContent);
      if (el.textContent !== value) el.replaceChildren(...renderLetters(value).childNodes);
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (parent.closest("script,style,[data-i18n],[data-i18n-ignore]") || parent.closest(".line")?.querySelector(".ch")) continue;
      const value = bind(textBindings, node, node.nodeValue);
      if (node.nodeValue !== value) node.nodeValue = value;
    }
    for (const attr of ["aria-label", "title", "alt", "placeholder", "aria-valuetext"]) {
      for (const el of root.querySelectorAll(`[${attr}]`)) {
        if (el.hasAttribute(`data-i18n-${attr}`) || el.closest("[data-i18n-ignore]")) continue;
        let bindings = attributeBindings.get(el);
        if (!bindings) attributeBindings.set(el, bindings = new Map());
        const old = bindings.get(attr), value = el.getAttribute(attr);
        if (old?.last === value && old.locale === locale) continue;
        const source = old?.last === value ? old.source : value;
        const translated = translateSource(source);
        bindings.set(attr, { source, last: translated, locale });
        if (value !== translated) el.setAttribute(attr, translated);
      }
    }
  };
  const unknown = new Set();
  const message = key => {
    if (!own(data.locales[locale].messages, key)) {
      if (!unknown.has(key)) { console.warn(`cracktro: localization: unknown message "${key}"`); unknown.add(key); }
      return undefined;
    }
    return data.locales[locale].messages[key];
  };
  const elements = attribute => [...root.querySelectorAll(`[${attribute}]`)];
  const translate = () => {
    for (const el of elements("data-i18n")) {
      const value = message(el.getAttribute("data-i18n"));
      if (value !== undefined) {
        if (el.children.length) fail("data-i18n belongs on a text-only leaf, not a container");
        if (el.textContent !== value) el.textContent = value;
      }
    }
    for (const attr of ["title", "aria-label", "placeholder", "alt"]) {
      for (const el of elements(`data-i18n-${attr}`)) {
        const value = message(el.getAttribute(`data-i18n-${attr}`));
        if (value !== undefined && el.getAttribute(attr) !== value) el.setAttribute(attr, value);
      }
    }
  };
  const relayout = () => {
    report = [];
    for (const group of elements("data-i18n-layout")) {
      const id = group.getAttribute("data-i18n-layout");
      if (!own(data.layouts, id)) fail(`unknown layout "${id}"`);
      const layout = data.layouts[id];
      // Hidden slides have no measurable font geometry. The class observer retries on entry.
      if (!group.getClientRects().length || getComputedStyle(group).visibility === "hidden") continue;
      const children = [...group.querySelectorAll("[data-i18n-box]")].filter(el =>
        el.closest("[data-i18n-layout]") === group);
      const nodes = new Map(children.map(el => [el.getAttribute("data-i18n-box"), el]));
      if (nodes.size !== children.length || nodes.size !== layout.boxes.length)
        fail(`layout "${id}" has missing, duplicate or extra boxes`);
      group.style.position = "relative";
      group.style.width = `${layout.width}px`;
      group.style.height = `${layout.height}px`;
      const apply = boxes => {
        for (const box of boxes) {
          const el = nodes.get(box.id);
          if (!el || el.parentElement !== group) fail(`layout "${id}" needs direct child box "${box.id}"`);
          if (el.getAttribute("data-i18n") !== box.key) fail(`box "${box.id}" needs data-i18n="${box.key}"`);
          resize.observe(el, { box: "border-box" });
          Object.assign(el.style, { position: "absolute", boxSizing: "border-box", margin: "0",
            left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`,
            height: "auto", minHeight: `${box.height}px`, fontSize: `${box.fontSize}px`,
            lineHeight: String(box.lineHeight), whiteSpace: "pre-wrap", overflowWrap: "anywhere" });
        }
      };
      apply(layout.plans[locale].boxes);
      // Measure in local CSS pixels, not viewport pixels (the presentation stage is scaled).
      const measured = layout.boxes.map(box => {
        const el = nodes.get(box.id);
        el.style.minHeight = `${box.height}px`;
        return { ...box, height: Math.max(box.height, el.offsetHeight, el.scrollHeight) };
      });
      const result = correctPositions(measured, layout.width, layout.height, layout.gap);
      apply(result.boxes);
      group.toggleAttribute("data-i18n-overflow", result.overflow.length > 0);
      report.push({ layout: id, ...result });
    }
    const signature = JSON.stringify([locale, report]);
    if (signature !== reportedLayout) {
      reportedLayout = signature;
      window.dispatchEvent(new CustomEvent("cracktro:localization-layout", { detail: { locale, layouts: report } }));
    }
    return report;
  };
  const refresh = () => { translate(); matchSource(); return relayout(); };
  const queue = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; refresh(); });
  };
  const resize = new ResizeObserver(queue);
  const language = value => {
    if (value === undefined) return locale;
    if (!own(data.locales, value)) fail(`unknown language "${value}"`);
    locale = value;
    translateSource = sourceTranslator(data, locale);
    document.documentElement.lang = locale;
    document.documentElement.dir = data.locales[locale].dir;
    const result = refresh();
    onLanguage?.(locale, translateSource);
    window.dispatchEvent(new CustomEvent("cracktro:language", { detail: { locale, layouts: result } }));
    return locale;
  };
  const choose = value => {
    language(value);
    try { localStorage.setItem(storageKey, locale); }
    catch (error) { console.warn("cracktro: localization: could not save language preference", error); }
    return locale;
  };
  const cycle = () => {
    const ids = Object.keys(data.locales);
    return choose(ids[(ids.indexOf(locale) + 1) % ids.length]);
  };
  language(locale);
  const mutations = new MutationObserver(queue);
  mutations.observe(root, { subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ["class", "hidden", "data-i18n", "data-i18n-layout", "data-i18n-box",
      "data-i18n-title", "data-i18n-aria-label", "data-i18n-placeholder", "data-i18n-alt",
      "aria-label", "title", "alt", "placeholder", "aria-valuetext"] });
  resize.observe(root);
  window.addEventListener("resize", queue);
  document.fonts?.addEventListener("loadingdone", queue);
  await document.fonts?.ready;
  refresh();
  return {
    sourceLocale: data.sourceLocale ?? data.defaultLocale,
    language,
    languages: () => Object.keys(data.locales),
    cycle,
    relayout: refresh,
    translateSource: text => translateSource(text),
  };
}

if (typeof window !== "undefined") window.CracktroLocalization = { mountLocalization, correctPositions };
