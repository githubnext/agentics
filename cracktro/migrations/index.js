const graphSteps = [doc => {
  for (const node of Object.values(doc.operators ?? {})) if (node?.op === "Loop") node.op = "Host";
  return { ...doc, version: 2 };
}], trackSteps = [];

/** Each array entry upgrades version index + 1 to the next version. */
export function upgrade(value, steps, path, applied, fail) {
  let current = value;
  if (!Number.isInteger(current?.version) || current.version < 1 || current.version > steps.length + 1) {
    fail(`${path}.version`, `Unsupported version ${current?.version}`);
    return current;
  }
  while (current.version <= steps.length) {
    const from = current.version;
    current = steps[from - 1](structuredClone(current));
    if (current?.version !== from + 1) throw new Error(`${path}: expected version ${from + 1}`);
    applied.push({ path, from, to: current.version });
  }
  return current;
}

export function migrate(graph, tracks, registry, fail) {
  const applied = [];
  graph = upgrade(graph, graphSteps, "graph", applied, fail);
  tracks = upgrade(tracks, trackSteps, "tracks", applied, fail);
  for (const [id, node] of Object.entries(graph?.operators ?? {})) {
    if (typeof node?.op !== "string" || !Object.hasOwn(registry, node.op)) continue;
    const def = registry[node.op], steps = def.migrations ?? [];
    if ((def.version ?? 1) !== steps.length + 1) throw new Error(`Missing migration for ${node.op}`);
    const value = { version: node.version === undefined ? 1 : node.version, params: node.params ?? {} };
    const upgraded = upgrade(value, steps, `operators.${id}`, applied, fail);
    if (value !== upgraded) {
      const next = { ...node, ...upgraded };
      graph = { ...graph, operators: { ...graph.operators, [id]: next } };
    }
  }
  return { graph, tracks, applied };
}
