/**
 * math.js as the formulas use it: an instance of their own with the functions the app brings (native/)
 * in it, the names a formula can't take, and formulas written out (TeX).
 */
import { all, create, type MathNode } from "mathjs";
import { COLOUR_MODELS } from "../blocks/registry.ts";
import type { Described } from "../science/described.ts";
import { FORMULA_FUNCTIONS } from "./native.ts";
import type { Running } from "./native/define.ts";

export const FORMULA_LANGUAGE: Described = {
  id: "formula-language",
  name: { standard: "The formulas' language" },
  definition:
    "Generators' formulas and the library's functions are math.js expressions: lines whose last gives the value, with math.js's operators and functions, the library's functions and those the app brings (Functions formulas call).",
  cite: [{ source: "mathjs" }],
};
/** What of this module the Science section lists (science/described.ts). */
export const METHODS = [FORMULA_LANGUAGE];

export const math = create(all, { matrix: "Array" });

/** What the formula running now reads (native/define.ts). */
let running: Running | null = null;
const now = (): Running => {
  if (running === null) throw new Error("only while a formula runs");
  return running;
};
/** Runs a formula with what its functions read. */
export const runningWith = <T>(what: Running, run: () => T): T => {
  running = what;
  try {
    return run();
  } finally {
    running = null;
  }
};

/** A function as math.js makes one a formula defines (FunctionAssignmentNode): typed, taking the
 * arguments it names, so a call with more or fewer fails, and math.js's map and filter hand it those
 * of theirs (value, index, list) as they do its own. The app's functions and the library's alike. */
export const typedFunction = (name: string, args: readonly string[], run: (...args: unknown[]) => unknown): ((...args: unknown[]) => unknown) =>
  math.typed(name, { [args.map(() => "any").join(",")]: run });

math.import(
  Object.fromEntries(
    FORMULA_FUNCTIONS.all.map((f) => [
      f.id,
      Object.assign(
        typedFunction(f.id, f.args, (...args) => f.call(now(), ...args)),
        { toTex: f.tex },
      ),
    ]),
  ),
  { override: true },
);

/**
 * What formulas can't call, as math.js advises (mathjs.org/docs/expressions/security.html): what changes
 * math.js, so every formula after it (config, import, createUnit; typed, whose methods clear and add
 * types and conversions), and what reads text as a formula. Each stands under its name in a formula's
 * scope (compile.ts) and a library function's (functions.ts), which math.js reads before its own:
 * math.js keeps its own, as it builds its functions from them.
 */
export const OFF_LIMITS: Readonly<Record<string, () => never>> = Object.fromEntries(
  Object.entries({
    "changes math.js for every formula": ["config", "import", "createUnit", "typed"],
    "reads text as a formula": [
      "evaluate",
      "parse",
      "compile",
      "parser",
      "resolve",
      "simplify",
      "simplifyConstant",
      "simplifyCore",
      "derivative",
      "rationalize",
      "symbolicEqual",
      "leafCount",
    ],
  }).flatMap(([why, names]) =>
    names.map((name) => [
      name,
      () => {
        throw new Error(`${name}() isn't for formulas: it ${why}`);
      },
    ]),
  ),
);

/** math.js's functions that give another value each call: a line calling one varies (compile.ts). */
export const RANDOM = ["random", "randomInt", "pickRandom"];
/** Whether a statement changes a list or an object in place (x[i] = …, x.p = …), in a function it
 * defines too: every name holding the same list sees the change. */
export const changesInPlace = (node: MathNode) =>
  node.filter((x) => x.type === "AssignmentNode" && (x as MathNode & { index: unknown }).index !== null).length > 0;

// ─────────────────────────────────────────────────────────────── names

/** A statement of a text, the line it starts on (1 the first), and the last line of those read with it. */
export type Statement = { node: MathNode; line: number; end: number };
/** A blank line's or a comment's: math.js reads nothing there. */
const isNothing = (node: MathNode) => node.type === "ConstantNode" && (node as unknown as { value: unknown }).value === undefined;
/** Where math.js stops reading, as a line and column of the text (it counts characters). */
const syntaxError = (e: unknown, text: string, first: number): Error => {
  const { message, char } = e as Error & { char?: number };
  if (typeof char !== "number") return new Error(`line ${first}: ${message}`);
  const before = text.slice(0, char).split("\n");
  return new Error(`line ${first + before.length - 1}, column ${before[before.length - 1].length + 1}: ${message.replace(/ \(char \d+\)$/, "")}`);
};
/**
 * A text's statements as math.js reads them, each with the line it starts on: read a line more at a
 * time until what is read parses. math.js ends a statement at a line's end wherever it can end there,
 * so a line that parses is never one the next continues: these are its own statements, and a slip
 * further down leaves those above as they are (`upTo`: read until as many are found, with those that
 * share the last one's lines). Blank lines and comments are none. Throws math.js's message, at its
 * line and column, where the text doesn't parse.
 */
export const statementsOf = (source: string, upTo = Infinity): Statement[] => {
  const lines = source.split("\n");
  const found: Statement[] = [];
  for (let start = 0, end = 0; end < lines.length && found.length < upTo; end++) {
    const text = lines.slice(start, end + 1).join("\n");
    let root: MathNode;
    try {
      root = math.parse(text);
    } catch (e) {
      if (end === lines.length - 1) throw syntaxError(e, text, start + 1);
      continue;
    }
    const nodes = root.type === "BlockNode" ? (root as unknown as { blocks: { node: MathNode }[] }).blocks.map((b) => b.node) : [root];
    for (const node of nodes) if (!isNothing(node)) found.push({ node, line: start + 1, end: end + 1 });
    start = end + 1;
  }
  return found;
};

const CHANNEL_TEX = new Map(COLOUR_MODELS.all.flatMap((model) => model.channels.map(({ id, tex }) => [id, tex ?? id] as const)));
const NAME = /^[A-Za-z][A-Za-z0-9_]*$/;
/** Whether math.js reads a word as a name, not as one of its constants (true, Infinity, …) or operators (not). */
const readAsName = (word: string) => {
  try {
    return math.parse(word).type === "SymbolNode";
  } catch {
    return false;
  }
};
/** The parameter every formula has: how many colours (declaration.ts). */
export const COUNT = "N";
const RESERVED = new Set(["n", COUNT, "prev", "seeds", "pi", "e", "phi", "i", ...CHANNEL_TEX.keys()]);

export const isName = (name: string) => NAME.test(name) && readAsName(name);
export const isReserved = (name: string) => RESERVED.has(name);
/** Throws where a name can't be one: `what` it would name ("seed", "parameter"). */
export const checkName = (name: string, what: string) => {
  if (!NAME.test(name)) throw new Error(`the ${what} "${name}" is no name: letters, digits and _, a letter first`);
  if (!readAsName(name)) throw new Error(`the ${what} "${name}" is no name math.js reads as one: it is one of its constants or operators`);
  if (isReserved(name)) throw new Error(`the ${what} "${name}" is taken (a channel, n, N, prev, seeds or a constant)`);
};

// ─────────────────────────────────────────────────────────────── written out

const plainSymbols = new Map<string, boolean>();
const TEX_OPTIONS = {
  handler: (node: MathNode, options: object) => {
    const n = node as MathNode & { items?: MathNode[]; name?: string; fn?: MathNode & { name?: string }; args?: MathNode[] };
    // A call of the library's functions (math.js knows them not): as an operator, rotateHue(…).
    if (n.type === "FunctionNode" && n.fn?.type === "SymbolNode" && n.fn.name!.length > 1 && !(n.fn.name! in math))
      return `\\operatorname{${n.fn.name}}\\left(${n.args!.map((a) => a.toTex(options)).join(",")}\\right)`;
    if (n.type === "ArrayNode" && n.items!.every((item) => item.type !== "ArrayNode"))
      return `\\left(${n.items!.map((item) => item.toTex(options)).join(",\\;")}\\right)`;
    if (n.type !== "SymbolNode") return undefined;
    if (CHANNEL_TEX.has(n.name!)) return ` ${CHANNEL_TEX.get(n.name!)}`;
    if (n.name!.length < 2) return undefined;
    if (!plainSymbols.has(n.name!)) plainSymbols.set(n.name!, math.parse(n.name!).toTex().trim() === n.name);
    return plainSymbols.get(n.name!) ? `\\mathit{${n.name}}` : undefined;
  },
};

export const texOf = (node: MathNode): string => node.toTex(TEX_OPTIONS as never);
/** Lines written out, the last one what `name` is. */
export const texOfLines = (nodes: MathNode[], name: string): string => {
  const lines = nodes.map(texOf);
  lines.push(`${name}=${lines.pop()}`);
  return lines.length > 1 ? `\\begin{gathered}${lines.join("\\\\")}\\end{gathered}` : lines[0];
};
