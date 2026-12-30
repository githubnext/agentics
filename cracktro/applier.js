import { sharedBytes, sharedViews, WRITE_SEQ, READY_BANK, LAYOUT_VERSION, SLOT_COUNT, REVISION, WORKER_US } from "./protocol.js";

export function mountTargets(root, worker, ambientElements) {
  const elements = new Map([[0, root]]);
  const original = new Map();
  function restoreAmbient() {
    if (!ambientElements) return;
    for (const target of targets)
      if (target?.saved) target.el.style.setProperty(target.prop, ...target.saved);
  }
  function remember(prop) {
    if (!original.has(prop)) original.set(prop, [root.style.getPropertyValue(prop), root.style.getPropertyPriority(prop)]);
  }
  function restore(prop) {
    const [value, priority] = original.get(prop);
    root.style.setProperty(prop, value, priority);
    original.delete(prop);
  }
  let version = -1, targets = [];
  function forget(el) {
    for (const [id, child] of elements) if (id && el.contains(child)) elements.delete(id);
  }
  function patch({ ops, slots, layoutVersion }) {
    restoreAmbient();
    const hostProps = new Set(slots.filter(s => s.id === 0 && s.ambient === undefined).map(s => s.prop));
    for (const target of targets)
      if (target?.el === root && !hostProps.has(target.prop) && original.has(target.prop)) restore(target.prop);
    for (const op of ops) {
      const el = elements.get(op.id);
      switch (op.op) {
        case "create": {
          const node = root.ownerDocument.createElement(op.tag);
          if (op.className) node.className = op.className;
          elements.get(op.parent).insertBefore(node, elements.get(op.before) ?? null);
          elements.set(op.id, node);
          break;
        }
        case "remove": forget(el); el.remove(); break;
        case "text":
          for (const child of el.children) forget(child);
          el.textContent = op.text;
          break;
        case "class": el.className = op.className; break;
        case "attr": op.value == null ? el.removeAttribute(op.name) : el.setAttribute(op.name, op.value); break;
        case "styleStatic":
          if (op.id === 0 && op.value === "" && original.has(op.name)) {
            restore(op.name);
            break;
          }
          if (op.id === 0) remember(op.name);
          el.style.setProperty(op.name, op.value);
          break;
        case "canvas": {
          const node = root.ownerDocument.createElement("canvas");
          node.width = op.width;
          node.height = op.height;
          el.append(node);
          const canvas = node.transferControlToOffscreen();
          worker.postMessage({ type: "canvasReady", id: op.id, canvas }, [canvas]);
          break;
        }
        default: throw new Error(`Unknown patch operation ${op.op}`);
      }
    }
    targets = [];
    for (const prop of hostProps) remember(prop);
    for (const { slot, id, prop, ambient } of slots) {
      const el = ambient === undefined ? elements.get(id) : ambientElements?.get(ambient);
      targets[slot] = el && { el, prop, last: NaN, saved: undefined };
      if (el && ambient !== undefined)
        targets[slot].saved = [el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop)];
    }
    version = layoutVersion;
  }
  function apply(layoutVersion, values) {
    if (layoutVersion !== version || values.length !== targets.length) return false;
    for (let i = 0; i < targets.length; i++) {
      const target = targets[i], value = values[i];
      if (!target || target.last === value) continue;
      target.el.style.setProperty(target.prop, String(value));
      target.last = value;
    }
    return true;
  }
  function clear() {
    restoreAmbient();
    for (const prop of original.keys()) restore(prop);
    for (const [id, el] of elements) if (id) el.remove();
    elements.clear();
  }
  return { patch, apply, clear };
}

/**
 * Transport only. The visit scheduler owns sampling and flushes on the deck tick.
 * @param {HTMLElement} root
 * @param {{worker?:Worker,onCompiled?:(info:object)=>void,
 * capacity?:number,transport?:"sab"|"transfer",onError?:(error:unknown)=>void,ambientElements?:Map<string,Element>,
 * onApplied?:(t:number,values:Float32Array,slots:import("./protocol.js").SlotDef[],revision:number,workerUs:number)=>void}} [options]
 */
export function createApplier(root, {
  worker = new Worker(new URL("./worker/index.js", import.meta.url), { type: "module" }),
  capacity, transport = globalThis.crossOriginIsolated ? "sab" : "transfer",
  onError = console.error, onApplied, ambientElements, onCompiled,
} = {}) {
  const sab = transport === "sab" ? new SharedArrayBuffer(sharedBytes(capacity)) : undefined;
  const shared = sab && sharedViews(sab);
  const dom = mountTargets(root, worker, ambientElements);
  const post = message => worker.postMessage(message);
  const recycle = ({ values: { buffer } }) => worker.postMessage({ type: "returnBuffer", buffer }, [buffer]);
  let pending, seq = 0, disposed = false, requested = 0;
  let snapshot = new Float32Array();
  let slots = [];
  worker.onerror = worker.onmessageerror = onError;
  worker.onmessage = ({ data }) => {
    if (disposed) return;
    if (data.type === "error") return onError(data);
    if (data.type === "compiled") return onCompiled?.(data);
    if (data.type === "ready") return flush();
    if (data.type === "patch") {
      try { dom.patch(data); }
      catch (error) { return onError(error); }
      slots = data.slots;
      if (shared) snapshot = new Float32Array(data.slots.length);
    } else if (data.type === "frame") {
      if (pending) recycle(pending);
      pending = data;
      if (data.capture) flush();
    }
  };
  post({ type: "init", transport, sab });
  function flush() {
    if (disposed) return;
    if (shared) {
      const { header, banks } = shared;
      const next = Atomics.load(header, WRITE_SEQ);
      if (next === seq || Atomics.load(header, SLOT_COUNT) !== snapshot.length) return;
      const version = Atomics.load(header, LAYOUT_VERSION);
      const bank = Atomics.load(header, READY_BANK);
      const t = shared.times[bank];
      const revision = Atomics.load(header, REVISION), workerUs = Atomics.load(header, WORKER_US);
      snapshot.set(banks[bank].subarray(0, snapshot.length));
      // A fast producer can lap the reader. Never apply a partially overwritten bank.
      if (Atomics.load(header, SLOT_COUNT) !== snapshot.length || Atomics.load(header, WRITE_SEQ) !== next) return;
      if (revision === requested && dom.apply(version, snapshot)) {
        seq = next;
        onApplied?.(t, snapshot, slots, revision, workerUs);
      }
    } else if (pending) {
      if (pending.revision === requested && dom.apply(pending.layoutVersion, pending.values))
        onApplied?.(pending.t, pending.values, slots, pending.revision, pending.workerUs);
      recycle(pending);
      pending = undefined;
    }
  }
  return {
    flush,
    load: (graph, tracks) => post({ type: "load", graph, tracks }),
    seek(sample) {
      requested = sample.revision;
      post({ type: "seek", ...sample });
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      worker.onmessage = worker.onerror = worker.onmessageerror = null;
      worker.terminate();
      dom.clear();
    },
  };
}
