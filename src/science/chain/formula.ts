/**
 * The language the app's data is written in: math.js expressions over names. Rules, locks and the
 * numbers standing in for a field read an encoding's fields by id (encodings/rules.ts); the curves of
 * transfer functions, colour models and operators read x, and so do what they are made of (curve.ts,
 * chain.ts). A formula is data: nothing in it runs as JavaScript.
 *
 * A formula of x is read once into plain steps, everything in it that is known beforehand worked out
 * then, and is undone by walking back from its value to x: one direction is written, the way its source
 * prints it, and the other derived.
 */
import { all, create, type EvalFunction, type MathNode } from "mathjs";

const math = create(all, { predictable: true });

// ─────────────────────────────────────────────────────────────── text

/** A text read: its tree, the names it reads (functions' among them), and what runs it over names. */
type Read = { node: MathNode; names: readonly string[]; code: EvalFunction };
const texts = new Map<string, Read>();
const read = (text: string): Read => {
  let found = texts.get(text);
  if (found === undefined) {
    const node = math.parse(text);
    const names = node.filter((n) => n.type === "SymbolNode").map((n) => (n as MathNode & { name: string }).name);
    texts.set(text, (found = { node, names: [...new Set(names)], code: node.compile() }));
  }
  return found;
};
/** The names a formula reads that math.js has nothing of its own for. */
export const namesIn = (text: string): readonly string[] => read(text).names.filter((name) => !(name in math));
/** A formula's value over names: a number, a text, true or false. */
export const evaluate = (text: string, scope: Readonly<Record<string, unknown>>): unknown => read(text).code.evaluate({ ...scope });

// ─────────────────────────────────────────────────────────────── a formula of x

/** Worked out from x and the numbers beside it: the others of the colour a curve is one number of. */
export type Run = (x: number, beside: readonly number[]) => number;
/** A value in a formula: how it is worked out, and what it is where that is known beforehand. */
export type Value = { run: Run; known?: number };
/** A function of x and its inverse. */
export type Through = { go: Run; back: Run };
/** What a formula of x can name besides x: values, functions of one number that can be undone (a curve
 * given a name), and functions of several the engine has. */
export type Names = {
  values: Readonly<Record<string, Value>>;
  curves: Readonly<Record<string, Through>>;
  functions: Readonly<Record<string, (...args: number[]) => number>>;
};
export const known = (value: number): Value => ({ run: () => value, known: value });
export const NO_NAMES: Names = { values: { pi: known(Math.PI) }, curves: {}, functions: {} };

const NOTHING: readonly number[] = [];
/** A value worked out from others: beforehand, where they all are known. */
const from = (parts: readonly Value[], run: Run): Value => (parts.every((part) => part.known !== undefined) ? known(run(NaN, NOTHING)) : { run });

const ONE: Record<string, (a: number) => number> = {
  log: Math.log,
  log2: Math.log2,
  log10: Math.log10,
  exp: Math.exp,
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  sin: Math.sin,
  cos: Math.cos,
};
const SEVERAL: Record<string, (...args: number[]) => number> = { min: Math.min, max: Math.max };
/** The functions of one number above that rise throughout, undone. */
const UNDONE: Record<string, (y: number) => number> = {
  log: Math.exp,
  log2: (y) => 2 ** y,
  log10: (y) => 10 ** y,
  exp: Math.log,
  sqrt: (y) => y * y,
  cbrt: (y) => y ** 3,
};
const TWO: Record<string, (a: Run, b: Run) => Run> = {
  "+": (a, b) => (x, v) => a(x, v) + b(x, v),
  "-": (a, b) => (x, v) => a(x, v) - b(x, v),
  "*": (a, b) => (x, v) => a(x, v) * b(x, v),
  "/": (a, b) => (x, v) => a(x, v) / b(x, v),
  "^": (a, b) => (x, v) => a(x, v) ** b(x, v),
  "<": (a, b) => (x, v) => Number(a(x, v) < b(x, v)),
  "<=": (a, b) => (x, v) => Number(a(x, v) <= b(x, v)),
  ">": (a, b) => (x, v) => Number(a(x, v) > b(x, v)),
  ">=": (a, b) => (x, v) => Number(a(x, v) >= b(x, v)),
  "==": (a, b) => (x, v) => Number(a(x, v) === b(x, v)),
  and: (a, b) => (x, v) => Number(a(x, v) !== 0 && b(x, v) !== 0),
  or: (a, b) => (x, v) => Number(a(x, v) !== 0 || b(x, v) !== 0),
};

/** A tree's node as math.js types it, as far as it is read here. */
type Node = MathNode & {
  content: Node;
  value: unknown;
  name: string;
  op: string;
  args: Node[];
  fn: Node;
  condition: Node;
  trueExpr: Node;
  falseExpr: Node;
};
const bare = (node: MathNode): Node => (node.type === "ParenthesisNode" ? bare((node as Node).content) : (node as Node));
const readsX = (node: MathNode) => node.filter((n) => n.type === "SymbolNode" && (n as Node).name === "x").length > 0;

const valueOf = (node: MathNode, names: Names): Value => {
  const n = bare(node);
  const no = (what: string): never => {
    throw new Error(`${node.toString()}: ${what}`);
  };
  if (n.type === "ConstantNode") return typeof n.value === "number" ? known(n.value) : no("no number");
  if (n.type === "SymbolNode") return n.name === "x" ? { run: (x) => x } : (names.values[n.name] ?? no(`names ${n.name}, which nothing gives`));
  if (n.type === "ConditionalNode") {
    const parts = [n.condition, n.trueExpr, n.falseExpr].map((part) => valueOf(part, names));
    const [when, then, otherwise] = parts.map((part) => part.run);
    return from(parts, (x, v) => (when(x, v) !== 0 ? then(x, v) : otherwise(x, v)));
  }
  const parts = (n.args ?? []).map((arg) => valueOf(arg, names));
  const [a, b] = parts.map((part) => part.run);
  if (n.type === "OperatorNode") {
    if (parts.length === 1 && n.op === "-") return from(parts, (x, v) => -a(x, v));
    if (parts.length === 1 && n.op === "not") return from(parts, (x, v) => Number(a(x, v) === 0));
    if (parts.length === 2 && n.op in TWO) return from(parts, TWO[n.op](a, b));
  }
  if (n.type === "FunctionNode") {
    const { name } = n.fn;
    if (name in names.curves) return from(parts, (x, v) => names.curves[name].go(a(x, v), v));
    if (name in ONE) return from(parts, (x, v) => ONE[name](a(x, v)));
    const f = names.functions[name] ?? SEVERAL[name];
    if (f !== undefined) return from(parts, (x, v) => f(...parts.map((part) => part.run(x, v))));
  }
  return no("not in the language of the app's data");
};

// ─────────────────────────────────────────────────────────────── undone

/** A node as a + b·u, u the smallest part of it that holds x; null where it isn't one. */
type Line = { a: Run; b: Run; u: Node };
const lineOf = (node: MathNode, names: Names): Line | null => {
  const n = bare(node);
  const inLeft = n.type === "OperatorNode" && n.args.length === 2 && readsX(n.args[0]);
  if (n.type === "OperatorNode" && n.args.length === 2 && ("+-*".includes(n.op) || (n.op === "/" && inLeft))) {
    if (inLeft === readsX(n.args[1])) return null;
    const [held, other] = inLeft ? n.args : [n.args[1], n.args[0]];
    const line = lineOf(held, names);
    if (line === null) return null;
    const c = valueOf(other, names).run;
    const { a, b, u } = line;
    if (n.op === "*" || n.op === "/") return { a: TWO[n.op](a, c), b: TWO[n.op](b, c), u };
    if (n.op === "+") return { a: TWO["+"](a, c), b, u };
    return inLeft ? { a: TWO["-"](a, c), b, u } : { a: TWO["-"](c, a), b: (x, v) => -b(x, v), u };
  }
  return { a: () => 0, b: () => 1, u: n };
};

/** A node's inverse: x from its value. Null where x can't be walked back to: it stands in it more than
 * once, or in a function that doesn't rise throughout. What x was scaled by 0 says nothing of x: 0. */
const undo = (node: MathNode, names: Names): Run | null => {
  const n = bare(node);
  if (n.type === "SymbolNode") return (y) => y;
  if (n.type === "FunctionNode" && n.args.length === 1) {
    const inner = undo(n.args[0], names);
    const { name } = n.fn;
    const back = names.curves[name]?.back ?? UNDONE[name];
    return inner === null || back === undefined ? null : (y, v) => inner(back(y, v), v);
  }
  if (n.type !== "OperatorNode") return null;
  if (n.args.length === 1) {
    const inner = undo(n.args[0], names);
    return inner === null || n.op !== "-" ? null : (y, v) => inner(-y, v);
  }
  const [left, right] = n.args;
  const inLeft = readsX(left);
  if (inLeft && readsX(right)) {
    // The ratio of two lines in one part u: (a + b·u) / (c + d·u).
    const [p, q] = [lineOf(left, names), lineOf(right, names)];
    if (n.op !== "/" || p === null || q === null || p.u.toString() !== q.u.toString()) return null;
    const inner = undo(p.u, names);
    return inner === null ? null : (y, v) => inner((p.a(y, v) - q.a(y, v) * y) / (q.b(y, v) * y - p.b(y, v)), v);
  }
  const inner = undo(inLeft ? left : right, names);
  if (inner === null) return null;
  const c = valueOf(inLeft ? right : left, names).run;
  switch (n.op) {
    case "+":
      return (y, v) => inner(y - c(y, v), v);
    case "-":
      return inLeft ? (y, v) => inner(y + c(y, v), v) : (y, v) => inner(c(y, v) - y, v);
    case "*":
      return (y, v) => {
        const k = c(y, v);
        return inner(k === 0 ? 0 : y / k, v);
      };
    case "/":
      return inLeft ? (y, v) => inner(y * c(y, v), v) : (y, v) => inner(c(y, v) / y, v);
    case "^":
      return inLeft ? (y, v) => inner(y ** (1 / c(y, v)), v) : (y, v) => inner(Math.log(y) / Math.log(c(y, v)), v);
    default:
      return null;
  }
};

/** A formula of x, and its inverse where x can be walked back to. */
export type OfX = Value & { back: Run | null };
export const ofX = (text: string, names: Names): OfX => {
  const { node } = read(text);
  return { ...valueOf(node, names), back: readsX(node) ? undo(node, names) : null };
};
/** A number: given, or a formula's over names. */
export type Num = number | string;
export const numberOf = (n: Num, names: Names): Value => (typeof n === "number" ? known(n) : valueOf(read(n).node, names));
