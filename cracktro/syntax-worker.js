// Only data crosses the network. Never import a remote module or run its TypeScript.
const definitions = "https://raw.githubusercontent.com/microsoft/monaco-editor/0418f2436ebd5e7af507e42d78d060091d3d8b80/src/languages/definitions";
const downloads = new Map();

function languageLiteral(source, tsLanguage) {
  const start = /^export\s+const\s+language\s*(?::\s*languages\.IMonarchLanguage\s*)?=\s*(?:<languages\.IMonarchLanguage>\s*)?(?=\{)/m.exec(source);
  if (!start) throw new Error("Expected a literal Monaco language export");
  let pos = start.index + start[0].length;
  const take = pattern => {
    const match = pattern.exec(source.slice(pos));
    if (match) pos += match[0].length;
    return match;
  };
  const skip = () => take(/^(?:\s|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*/);
  const fail = () => { throw new Error(`Unsupported expression in Monaco language at offset ${pos}`); };
  const string = () => {
    const quoted = take(/^(?:'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")/);
    if (!quoted) fail();
    return quoted[0].slice(1, -1).replace(/\\(u[\da-f]{4}|x[\da-f]{2}|.)/gi, (_, e) =>
      e.length > 1 ? String.fromCharCode(parseInt(e.slice(1), 16)) :
        ({ n: "\n", r: "\r", t: "\t", b: "\b", f: "\f", v: "\v", 0: "\0" })[e] ?? e);
  };
  function read() {
    skip();
    const c = source[pos];
    if (c === "'" || c === '"') return string();
    if (c === "[" || c === "{") {
      const array = c === "[", close = array ? "]" : "}", result = array ? [] : Object.create(null);
      pos++;
      for (skip(); source[pos] !== close; skip()) {
        if (array) result.push(read());
        else {
          const key = take(/^[\w$]+/)?.[0] ?? string();
          skip();
          if (source[pos++] !== ":") fail();
          result[key] = read();
        }
        skip();
        if (source[pos] === ",") pos++;
        else if (source[pos] !== close) fail();
      }
      pos++;
      return result;
    }
    // A slash inside a character class does not end a regex literal.
    const regex = take(/^\/((?:\\.|\[(?:\\.|[^\]\\])*\]|[^/\\[\n])+)\/([a-z]*)/);
    if (regex) return new RegExp(regex[1], regex[2]);
    const scalar = take(/^(?:true|false|null|-?\d+(?:\.\d+)?)/);
    if (scalar) return JSON.parse(scalar[0]);
    // JavaScript reuses TypeScript's tokenizer, operators and regexes.
    const ref = take(/^tsLanguage\.(\w+)/);
    if (ref && tsLanguage && Object.hasOwn(tsLanguage, ref[1])) return tsLanguage[ref[1]];
    fail();
  }
  const grammar = read();
  skip();
  if (pos < source.length && source[pos] !== ";") fail();
  return grammar;
}

function download(id) {
  if (!downloads.has(id)) {
    const source = fetch(`${definitions}/${id}/${id}.ts`, {
      credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", signal: AbortSignal.timeout(5000),
    }).then(response => {
      if (!response.ok) throw new Error(`Monaco definition ${id}: HTTP ${response.status}`);
      return response.text();
    });
    const pending = Promise.all([source, id === "javascript" ? download("typescript") : null])
      .then(([text, ts]) => languageLiteral(text, ts))
      .catch(error => { downloads.delete(id); throw error; });
    downloads.set(id, pending);
  }
  return downloads.get(id);
}

// These languages aren't in monaco-editor/src/languages/definitions.
const kql = {
  ignoreCase: true,
  keywords: "as by count datatable distinct evaluate extend externaldata find fork getschema in invoke join kind let limit lookup make-series mv-apply mv-expand on order parse partition print project project-away project-keep project-rename project-reorder range render sample search serialize set sort summarize take top union where with asc desc".split(" "),
  operators: "and or not between contains has has_any has_all startswith endswith matches regex".split(" "),
  tokenizer: {
    root: [
      [/\/\/.*$/, "comment"], [/```/, "string", "@multiline"],
      [/@?"(?:""|\\.|[^"\\])*"|@?'(?:''|\\.|[^'\\])*'/, "string"],
      [/\b\d+(?:\.\d+)?(?:ms|[smhd])?\b/, "number"],
      [/[a-z_]\w*(?:-(?:series|apply|expand|away|keep|rename|reorder))?/, {
        cases: { "@keywords": "keyword", "@operators": "operator", "true|false|null": "constant", "@default": "identifier" },
      }],
      [/[|!=<>+*/-]+/, "operator"],
    ],
    multiline: [[/```/, "string", "@pop"], [/[^`]+|`/, "string"]],
  },
};
const lean = {
  unicode: true,
  keywords: "import open namespace section end variable universe structure inductive class instance def abbrev theorem lemma example axiom opaque noncomputable private protected partial mutual where deriving match with if then else do let in fun forall exists by have show from calc suffices exact apply intro intros rfl simp rw cases induction constructor assumption decide omega trivial sorry".split(" "),
  types: "Prop Type Sort Nat Int Bool List String True False".split(" "),
  tokenizer: {
    root: [
      [/--.*$/, "comment"], [/\/-/, "comment", "@comment"],
      [/"(?:[^"\\]|\\.)*"/, "string"], [/#\w+/, "keyword.directive"], [/\d+/, "number"],
      [/[\p{L}_][\p{L}\p{M}\p{N}_'!?]*/u, { cases: { "@keywords": "keyword", "@types": "type", "@default": "identifier" } }],
      [/[∀∃λ→←↔⇒∧∨¬≠≤≥∈⟨⟩:=<>+*/-]+/, "operator"],
    ],
    comment: [[/\/-/, "comment", "@push"], [/-\//, "comment", "@pop"], [/[^/-]+|[/-]/, "comment"]],
  },
};

// Small Monarch subset for source listings. Compile rules once, not once per line.
function compile(id, grammar) {
  const { tokenizer, defaultToken = "source", tokenPostfix = `.${id}`, ignoreCase, unicode } = grammar;
  const start = grammar.start ?? Object.keys(tokenizer)[0];
  const fold = word => ignoreCase ? word.toLowerCase() : word;
  const brackets = new Map();
  for (const pair of grammar.brackets ?? [
    ["{", "}", "delimiter.curly"], ["[", "]", "delimiter.square"],
    ["(", ")", "delimiter.parenthesis"], ["<", ">", "delimiter.angle"],
  ]) {
    const [open, close, token] = Array.isArray(pair) ? pair : [pair.open, pair.close, pair.token];
    brackets.set(open, token);
    brackets.set(close, token);
  }
  function expand(pattern, path = []) {
    const source = pattern instanceof RegExp ? pattern.source : pattern;
    if (typeof source !== "string") throw new Error(`Expected a regex in ${id}: ${path.join(" -> ")}`);
    return source.replace(/@@|@(\w+)/g, (_, name) => {
      if (!name) return "@";
      if (path.includes(name)) throw new Error(`Recursive Monarch pattern: ${name}`);
      return `(?:${expand(grammar[name], [...path, name])})`;
    });
  }
  function guard(key) {
    if (key === "@default") return () => true;
    if (key === "@eos") return (_, m) => m[0].length === m.input.length;
    if (key.startsWith("@")) {
      const list = grammar[key.slice(1)];
      if (!Array.isArray(list)) throw new Error(`Expected a Monarch word list: ${key}`);
      const words = new Set(list.map(fold));
      return text => words.has(fold(text));
    }
    const equality = /^\$(\d+)==\$S(\d+)$/.exec(key);
    if (equality) return (_, m, state) => m[equality[1]] === state.split(".")[+equality[2] - 1];
    const pattern = new RegExp(`^(?:${key})$`, ignoreCase ? "i" : "");
    return text => pattern.test(text);
  }
  function action(spec) {
    if (typeof spec === "string") return { token: spec };
    if (Array.isArray(spec)) return spec.map(action);
    if (spec.cases) return { cases: Object.entries(spec.cases).map(([key, value]) => [guard(key), action(value)]) };
    if (typeof spec.token !== "string" || spec.nextEmbedded || spec.goBack)
      throw new Error(`Unsupported Monarch action in ${id}`);
    return spec;
  }
  const states = new Map();
  function rules(name, path = []) {
    if (states.has(name)) return states.get(name);
    if (!Array.isArray(tokenizer[name]) || path.includes(name)) throw new Error(`Invalid Monarch state: ${name}`);
    const list = tokenizer[name].flatMap(rule => {
      if (rule.include) return rules(rule.include.replace(/^@/, ""), [...path, name]);
      const [pattern, spec, next] = Array.isArray(rule) ? rule : [rule.regex, rule.action];
      const flags = (ignoreCase || pattern.ignoreCase ? "i" : "") + (unicode || pattern.unicode ? "u" : "");
      const source = expand(pattern);
      return { regex: new RegExp(`^(?:${source})`, flags), bol: source.startsWith("^"), action: action(spec), next };
    });
    states.set(name, list);
    return list;
  }
  const fallback = { token: defaultToken };
  function tokenizeLine(line, stack) {
    const runs = [];
    let pos = 0, retries = 0;
    function emit(text, spec, match, next) {
      const state = stack.at(-1);
      const substitute = value => value.replace(/\$(\d+)/g, (_, n) => match[n] ?? "");
      while (spec.cases) spec = spec.cases.find(([test]) => test(text, match, state))?.[1] ?? fallback;
      next ??= spec.next;
      if (next === "@popall") stack.length = 1;
      else if (next === "@pop") { if (stack.length > 1) stack.pop(); }
      else if (next === "@push") stack.push(state);
      else if (next) stack.push(substitute(next.replace(/^@/, "")));
      if (spec.switchTo) stack[stack.length - 1] = substitute(spec.switchTo.replace(/^@/, ""));
      if (!text) return;
      if (spec.token === "@rematch") {
        if (text !== match[0]) throw new Error(`Cannot rematch a partial capture in ${id}`);
        return;
      }
      const kind = spec.token === "@brackets" ? brackets.get(text) ?? defaultToken : substitute(spec.token);
      const token = kind ? kind + tokenPostfix : "";
      if (runs.at(-1)?.token === token) runs.at(-1).text += text;
      else runs.push({ text, token });
      pos += text.length;
    }
    // Monarch evaluates a blank line once, e.g. /^$/ can close a block.
    do {
      const state = stack.at(-1), rest = line.slice(pos), before = pos;
      let match;
      for (const rule of rules(Object.hasOwn(tokenizer, state) ? state : state.split(".")[0])) {
        if (rule.bol && pos) continue;
        match = rule.regex.exec(rest);
        if (!match) continue;
        if (Array.isArray(rule.action)) {
          if (match.length !== rule.action.length + 1 || match.slice(1).join("") !== match[0])
            throw new Error(`Monarch captures must cover the match in ${id}`);
          rule.action.forEach((part, i) => emit(match[i + 1], part, match));
        } else emit(match[0], rule.action, match, rule.next);
        break;
      }
      if (!match && rest) emit(rest[0], fallback, [rest[0]]);
      if (pos !== before) retries = 0;
      else if (++retries > 32) throw new Error(`Monarch rule made no progress in ${id}`);
    } while (pos < line.length);
    return runs;
  }
  rules(start);
  return lines => {
    const stack = [start];
    return lines.map(line => tokenizeLine(line, stack));
  };
}

export async function loadGrammar(id, custom) {
  if (typeof id !== "string" || !/^[a-z][a-z0-9_-]*$/.test(id)) throw new Error("Invalid language ID");
  return compile(id, custom ?? (id === "kql" ? kql : id === "lean" ? lean : await download(id)));
}

if (typeof self !== "undefined" && typeof document === "undefined") {
  const tokenizers = new Map();
  self.onmessage = async ({ data: { job, id, grammar, lines } }) => {
    try {
      if (!tokenizers.has(id)) {
        const pending = loadGrammar(id, grammar).catch(error => { tokenizers.delete(id); throw error; });
        tokenizers.set(id, pending);
      }
      const tokenize = await tokenizers.get(id);
      self.postMessage({ job, result: tokenize(lines) });
    } catch (error) {
      self.postMessage({ job, error: String(error.message || error) });
    }
  };
}
