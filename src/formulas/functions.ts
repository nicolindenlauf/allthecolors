/**
 * The library's functions, written in the formula language: compiled, and bound together as the
 * formulas call them.
 */
import type { MathNode } from "mathjs";
import { changesInPlace, isName, isReserved, math, OFF_LIMITS, RANDOM, statementsOf, texOf, texOfLines, typedFunction } from "./math.ts";
import { FORMULA_FUNCTIONS } from "./native.ts";

/**
 * A function of the library, written in the formula language: its name and arguments, then its
 * value, either on one line (math.js's own way) or as lines, the last one giving it:
 *
 *   rotateHue(c, degrees) = withHue(c, hue(c) + degrees)
 *
 *   bitrev(n, base)
 *   digits = 0:ceil(log(n + 1, base))
 *   sum(mod(floor(n ./ base .^ digits), base) ./ base .^ (digits + 1))
 *
 * Its lines see its arguments, the library's functions (so one calls another, or itself) and all
 * the formulas see besides a generator's own variables: math.js, the built-in functions.
 */
export type LibraryFunction = {
  name: string;
  params: string[];
  tex: string;
  lines: { evaluate: (scope: Map<string, unknown>) => unknown }[];
  /** The names its lines read (the functions they call among them), and whether they change a list in
   * place (math.ts changesInPlace). */
  reads: ReadonlySet<string>;
  inPlace: boolean;
};

const FUNCTION_FIRST = 'start with its name and arguments: "f(x, y) = …", or "f(x, y)" and lines after';

/** A function's text compiled (throws where it can't be). */
export const compileFunction = (source: string): LibraryFunction => {
  const nodes = statementsOf(source).map((s) => s.node);
  if (nodes.length === 0) throw new Error(`Enter a function: ${FUNCTION_FIRST}.`);
  const head = nodes[0] as MathNode & {
    name?: string;
    params?: string[];
    expr?: MathNode;
    fn?: MathNode & { name?: string };
    args?: (MathNode & { name?: string })[];
  };
  let name: string;
  let params: string[];
  let body: MathNode[];
  if (head.type === "FunctionAssignmentNode") {
    if (nodes.length > 1) throw new Error("a function given on one line (f(x) = …) has no lines after it");
    [name, params, body] = [head.name!, head.params!, [head.expr!]];
  } else if (head.type === "FunctionNode" && head.fn?.type === "SymbolNode" && head.args!.every((a) => a.type === "SymbolNode")) {
    [name, params, body] = [head.fn.name!, head.args!.map((a) => a.name!), nodes.slice(1)];
    if (body.length === 0) throw new Error(`after ${name}(${params.join(", ")}), give its value: a line, the last one giving it`);
  } else throw new Error(FUNCTION_FIRST);
  if (!isName(name)) throw new Error(`"${name}" is no name: letters, digits and _, a letter first`);
  if (name in math) throw new Error(`${name} is ${FORMULA_FUNCTIONS.get(name) ? "built in" : "math.js's own"}: name it otherwise`);
  if (isReserved(name)) throw new Error(`${name} is taken (a channel, n, N, prev, seeds or a constant): name it otherwise`);
  params.forEach((p) => {
    if (params.indexOf(p) !== params.lastIndexOf(p)) throw new Error(`${name}: the argument ${p} is named twice`);
  });
  const tex = texOfLines(body, `\\operatorname{${name}}\\left(${params.map((p) => texOf(math.parse(p))).join(",")}\\right)`);
  const reads = new Set(body.flatMap((node) => node.filter((x) => x.type === "SymbolNode").map((x) => (x as MathNode & { name: string }).name)));
  return { name, params, tex, lines: body.map((node) => node.compile()), reads, inPlace: body.some(changesInPlace) };
};

/** The library's functions together, as the formulas call them: each by name, the first of a name
 * in the library's order (a later one of the same name is left out, and says so). */
export type Functions = {
  /** By name, as the formulas' scope holds them. */
  readonly scope: Readonly<Record<string, (...args: unknown[]) => unknown>>;
  /** What became of each text given: its name, or why it is left out. */
  readonly each: readonly { source: string; name: string | null; error: string | null }[];
  /** Those a call of may give another value for the same arguments or change a list handed to it: each
   * that calls math.js's random functions or changes a list in place, or calls one that does (a formula
   * calling one runs every line for every colour: compile.ts varyingOf). */
  readonly impure: ReadonlySet<string>;
};
export const NO_FUNCTIONS: Functions = { scope: {}, each: [], impure: new Set() };

/** How deep functions may call each other (themselves) before it is taken as endless. */
const DEPTH = 200;
let depth = 0;

/** The library's function texts, in its order, as the formulas call them. One that doesn't compile
 * still answers to its name where it has one: called, it fails with why. */
export const bindFunctions = (sources: readonly string[]): Functions => {
  const scope: Record<string, (...args: unknown[]) => unknown> = {};
  const each: Functions["each"][number][] = [];
  const bound: LibraryFunction[] = [];
  for (const source of sources) {
    let f: LibraryFunction;
    try {
      f = compileFunction(source);
    } catch (e) {
      const message = (e as Error).message;
      // Its name, on its first line other than a blank one or a comment.
      const name = /^(?:[ \t]*(?:#[^\n]*)?\n)*\s*([A-Za-z][A-Za-z0-9_]*)\s*\(/.exec(source)?.[1] ?? null;
      each.push({ source, name, error: message });
      if (name !== null && !(name in scope) && !(name in math) && !isReserved(name))
        scope[name] = () => {
          throw new Error(`${name}(): ${message}`);
        };
      continue;
    }
    if (Object.hasOwn(scope, f.name)) {
      each.push({ source, name: f.name, error: `another ${f.name} comes before it in the library, so formulas call that one: name this one otherwise` });
      continue;
    }
    each.push({ source, name: f.name, error: null });
    bound.push(f);
    const { name, params, lines } = f;
    scope[name] = typedFunction(name, params, (...args: unknown[]) => {
      if (depth >= DEPTH) throw new Error(`${name}(): calls go ${DEPTH} deep (does it call itself without end?)`);
      const local = new Map<string, unknown>([...Object.entries(OFF_LIMITS), ...Object.entries(scope)]);
      params.forEach((p, i) => local.set(p, args[i]));
      depth++;
      try {
        let value: unknown;
        for (const line of lines) value = line.evaluate(local);
        return value;
      } catch (e) {
        const message = (e as Error).message;
        throw new Error(message.startsWith(`${name}(`) ? message : `${name}(): ${message}`);
      } finally {
        depth--;
      }
    });
  }
  const impure = new Set<string>();
  for (let grew = true; grew;) {
    grew = false;
    for (const f of bound)
      if (!impure.has(f.name) && (f.inPlace || [...f.reads].some((name) => RANDOM.includes(name) || impure.has(name)))) {
        impure.add(f.name);
        grew = true;
      }
  }
  return { scope, each, impure };
};

/** A function's text as the library's card shows it: compiled, and failing where the formulas leave
 * it out (another of its name comes first). */
export const describeFunction = (source: string, functions: Functions): LibraryFunction => {
  const f = compileFunction(source);
  const bound = functions.each.find((e) => e.source === source);
  if (bound !== undefined && bound.error !== null) throw new Error(bound.error);
  return f;
};
