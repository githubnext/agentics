const functions = { sin: Math.sin, cos: Math.cos, abs: Math.abs, floor: Math.floor, sqrt: Math.sqrt };

// Compile once to closures. Only the grammar below can select operations.
export function expression(source) {
  if (source.length > 512) throw new Error("Expression too long");
  const tokens = source.match(/(?:\d+\.?\d*|\.\d+)|[a-zA-Z_]\w*|\S/g) ?? [];
  let index = 0;
  function group() {
    if (tokens[index++] !== "(") throw new Error("Expected (");
    const value = sum();
    if (tokens[index++] !== ")") throw new Error("Expected )");
    return value;
  }
  function atom() {
    if (tokens[index] === "(") return group();
    const token = tokens[index++];
    if (token === "-") {
      const arg = atom();
      return frame => -arg(frame);
    }
    if (["t", "beat", "bar"].includes(token)) return frame => frame[token];
    if (Object.hasOwn(functions, token)) {
      const arg = group();
      return frame => functions[token](arg(frame));
    }
    const n = Number(token);
    if (!Number.isFinite(n)) throw new Error(`Unexpected expression token ${token}`);
    return () => n;
  }
  function product() {
    let value = atom();
    while (["*", "/", "%"].includes(tokens[index])) {
      const op = tokens[index++], left = value, right = atom();
      value = frame => op === "*" ? left(frame) * right(frame) : op === "/" ? left(frame) / right(frame) : left(frame) % right(frame);
    }
    return value;
  }
  function sum() {
    let value = product();
    while (["+", "-"].includes(tokens[index])) {
      const op = tokens[index++], left = value, right = product();
      value = frame => op === "+" ? left(frame) + right(frame) : left(frame) - right(frame);
    }
    return value;
  }
  const result = sum();
  if (index !== tokens.length) throw new Error(`Unexpected expression token ${tokens[index]}`);
  return result;
}
