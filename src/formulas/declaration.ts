/**
 * A formula's declaration: the JSON object it starts with, naming the seeds it takes (each by name, with
 * what it is for, shown at its ⓘ) and its parameters by name: numbers (with defaults and ranges), or
 * curves (their default points [x, y], from x = 0 to 1, called as functions). A parameter may say what
 * it is for ({"value": …, "note": "…"}). What the generator is, what it needs of the working encoding
 * and where its method is published are the generator's own settings, beside its formula.
 *
 * Every formula has N, how many colours it gives (n runs from 0 to N − 1): a whole number, 9 unless
 * it declares its own default, range or note among its parameters ({"N": {"value": 12, "max": 32}}).
 *
 * A formula works on the pipeline's working encoding's numbers, its seeds brought in by the input
 * conversion, so one whose point is a hue needs no more:
 *
 *   {}
 *   rotateHue(seed, n * 360 / phi^2)
 *
 * One reading a model's channels needs that model (the generator's rules say so):
 *
 *   {"seeds": {"base": "The first colour"},
 *    "params": {"turn": {"value": 137.5, "min": 0, "max": 360, "note": "Degrees a step"}, "ease": [[0, 0], [1, 1]]}}
 *   [h + ease(n / N) * turn, s, l]
 *
 * The seeds are an image's colours: they come in one encoding, the view's. None declared: one, `seed`.
 */
import type { MathNode } from "mathjs";
import { curveProblem, isCurve, type Curve } from "../science/curve.ts";
import { channelsOf, type Encoding } from "../science/encodings/index.ts";
import { checkName, COUNT, statementsOf, type Statement } from "./math.ts";

/** A seed: its name, and what it is for (shown at its ⓘ), where the formula says. */
export type SeedDecl = { name: string; note: string | null };
/** A parameter's value: a number, or a curve. */
export type ParamValue = number | Curve;
export type ParamDecl = {
  name: string;
  /** A number (with its range), or a curve. */
  kind: "number" | "curve";
  default: ParamValue;
  min: number | null;
  max: number | null;
  step: number | null;
  /** A whole number (N, how many colours). */
  whole: boolean;
  /** What it is for (shown at its ⓘ), where the formula says. */
  note: string | null;
};

/** A parameter's value as its declaration takes it: the declared default where it is the other kind
 * (e.g. a number kept from before the parameter became a curve). */
export const paramValue = (p: ParamDecl, value: unknown): ParamValue =>
  p.kind === "curve" ? (isCurve(value) ? value : p.default) : typeof value === "number" && Number.isFinite(value) ? value : p.default;

/** A formula's declaration: its seeds, and its parameters, N (how many colours) last. */
export type Declaration = { seeds: SeedDecl[]; params: ParamDecl[] };

/** N where a formula declares nothing of it. */
const COUNT_DEFAULT: ParamDecl = {
  name: COUNT,
  kind: "number",
  default: 9,
  min: 1,
  max: 64,
  step: 1,
  whole: true,
  note: "How many colours it gives: N in the formula, n running from 0 to N − 1.",
};
/** N as a formula declares it: its default, range and note, each the default's where it gives none. */
const countOf = (declared: ParamDecl | undefined): ParamDecl => {
  if (declared === undefined) return COUNT_DEFAULT;
  const whole = (v: number | null) => v === null || (Number.isInteger(v) && v >= 1);
  if (declared.kind !== "number" || !whole(declared.default as number) || !whole(declared.min) || !whole(declared.max))
    throw new Error(`"${COUNT}" is how many colours: a whole number, 1 or more (with its "min" and "max")`);
  return inRange(
    {
      ...declared,
      min: declared.min ?? COUNT_DEFAULT.min,
      max: declared.max ?? COUNT_DEFAULT.max,
      step: 1,
      whole: true,
      note: declared.note ?? COUNT_DEFAULT.note,
    },
    { min: declared.min === null ? " (where it gives none)" : "", max: declared.max === null ? " (where it gives none)" : "" },
  );
};
/** A number with its default in its range, the range the right way round (`whose`: said after a
 * bound the formula doesn't give). */
const inRange = (p: ParamDecl, whose = { min: "", max: "" }): ParamDecl => {
  if (p.kind !== "number") return p;
  const [value, { min, max }] = [p.default as number, p];
  const what = `the parameter "${p.name}"`;
  if (min !== null && max !== null && min > max) throw new Error(`${what}: its "min" ${min}${whose.min} is above its "max" ${max}${whose.max}`);
  if (min !== null && value < min) throw new Error(`${what}: its value ${value} is below its "min" ${min}${whose.min}`);
  if (max !== null && value > max) throw new Error(`${what}: its value ${value} is above its "max" ${max}${whose.max}`);
  return p;
};

// ─────────────────────────────────────────────────────────────── read

/** A note, where one is given: text. */
const noteOf = (value: unknown, what: string): string | null => {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") throw new Error(`${what}: "note" is text`);
  return value.trim() || null;
};
/** An encoding's channels as a formula gives them: "[l, c, h]". */
export const channelNames = (e: Encoding) =>
  `[${channelsOf(e)
    .map((c) => c.id)
    .join(", ")}]`;

/** The declaration as math.js reads the formula's first statement (an object). */
const readDeclaration = (value: unknown): Declaration => {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(DECLARE_FIRST);
  const record = value as Record<string, unknown>;
  const KEYS = ["seeds", "params"];
  const extra = Object.keys(record).filter((k) => !KEYS.includes(k));
  if (extra.length)
    throw new Error(
      `the declaration has ${KEYS.map((k) => `"${k}"`).join(" and ")}, not ${extra.map((k) => `"${k}"`).join(", ")}${extra.some((k) => ["in", "out", "seedsIn"].includes(k)) ? " (what it needs of the working encoding: the generator's rules)" : extra.includes("note") ? " (what it is: the generator's note)" : ""}`,
    );
  const seedsValue = record.seeds ?? { seed: null };
  if (typeof seedsValue !== "object" || seedsValue === null || Array.isArray(seedsValue))
    throw new Error('"seeds": {"name": what it is for (text, or null), …}');
  const seeds = Object.entries(seedsValue).map(([name, note]): SeedDecl => {
    checkName(name, "seed");
    if (note !== null && typeof note !== "string") throw new Error(`the seed "${name}" is what it is for: text, or null`);
    return { name, note: note?.trim() || null };
  });
  if (seeds.length === 0) throw new Error('"seeds" needs one seed at least');
  const paramsValue = record.params ?? {};
  if (typeof paramsValue !== "object" || paramsValue === null || Array.isArray(paramsValue))
    throw new Error(
      '"params": {"name": a number, {"value", "min", "max", "step", "note"} or a curve [[0, y], …, [1, y]] (with a note: {"value": [[0, y], …], "note": "…"}), …}',
    );
  const curve = (name: string, points: unknown) => {
    const problem = curveProblem(points);
    if (problem !== null) throw new Error(`the curve "${name}": ${problem}`);
    return points as Curve;
  };
  const declaredParams = Object.entries(paramsValue).map(([name, spec]): ParamDecl => {
    if (name !== COUNT) checkName(name, "parameter");
    if (seeds.some((s) => s.name === name)) throw new Error(`"${name}" is a seed and a parameter`);
    const what = `the parameter "${name}"`;
    const plain = { min: null, max: null, step: null, whole: false, note: null };
    if (typeof spec === "number" && Number.isFinite(spec)) return { ...plain, name, kind: "number", default: spec };
    if (Array.isArray(spec)) return { ...plain, name, kind: "curve", default: curve(name, spec), min: 0, max: 1 };
    if (spec === null || typeof spec !== "object") throw new Error(`${what} is a number, a curve [[0, y], …, [1, y]], or {"value": one of them, …}`);
    const s = spec as Record<string, unknown>;
    // What it may say: a curve its points and note; a number its range and step too (N, a whole
    // number, its range: it counts in ones).
    const kind = Array.isArray(s.value) ? "curve" : "number";
    const keys = kind === "curve" ? ["value", "note"] : name === COUNT ? ["value", "min", "max", "note"] : ["value", "min", "max", "step", "note"];
    const extra = Object.keys(s).filter((k) => !keys.includes(k));
    const quoted = keys.map((k) => `"${k}"`);
    if (extra.length)
      throw new Error(
        `${what}${kind === "curve" ? ", a curve," : ""} has ${quoted.slice(0, -1).join(", ")} and ${quoted.at(-1)}, not ${extra.map((k) => `"${k}"`).join(", ")}`,
      );
    const note = noteOf(s.note, what);
    if (kind === "curve") return { ...plain, name, kind, default: curve(name, s.value), min: 0, max: 1, note };
    const number = (key: string) => {
      const v = s[key];
      if (v === undefined) return null;
      if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`${what}: its "${key}" is a number`);
      return v;
    };
    const initial = number("value");
    if (initial === null) throw new Error(`${what} needs a "value"`);
    const step = number("step");
    if (step !== null && !(step > 0)) throw new Error(`${what}: its "step" is above 0`);
    return inRange({ name, kind, default: initial, min: number("min"), max: number("max"), step, whole: false, note });
  });
  const count = countOf(declaredParams.find((p) => p.name === COUNT));
  return { seeds, params: [...declaredParams.filter((p) => p.name !== COUNT), count] };
};

const DECLARE_FIRST = 'start with the declaration, e.g. {} (one seed, no parameters) or {"seeds": {"from": null, "to": null}}';

/** A declaration's value as data, as JSON writes it (objects, lists, numbers, text, true, false and
 * null; a number's sign too): read off what math.js parses, nothing of it run. */
const dataOf = (node: MathNode): unknown => {
  const n = node as MathNode & { properties?: Record<string, MathNode>; items?: MathNode[]; value?: unknown; fn?: string; args?: MathNode[] };
  if (n.type === "ObjectNode") return Object.fromEntries(Object.entries(n.properties!).map(([key, value]) => [key, dataOf(value)]));
  if (n.type === "ArrayNode") return n.items!.map(dataOf);
  if (n.type === "ConstantNode") return n.value;
  if (n.type === "OperatorNode" && n.fn === "unaryMinus" && n.args![0].type === "ConstantNode") {
    const value = dataOf(n.args![0]);
    if (typeof value === "number") return -value;
  }
  throw new Error(`the declaration is data, as JSON writes it: ${node.toString()} is a calculation`);
};

/** The declaration a formula's statements start with (statementsOf): an object, on lines of its own
 * (the formula's lines start on the line after it: bodyOf). */
export const declarationFrom = (statements: readonly Statement[]): Declaration => {
  const [head, next] = statements;
  const node = head?.node;
  if (node?.type === "ObjectNode") {
    if (next !== undefined && next.line === head.line)
      throw new Error(`${DECLARE_FIRST}, on lines of its own: start the formula's lines on the line after it (line ${head.end + 1})`);
    return readDeclaration(dataOf(node));
  }
  if (node?.type === "AccessorNode" && (node as unknown as { object: MathNode }).object.type === "ObjectNode")
    throw new Error(`${DECLARE_FIRST}, on lines of its own: math.js reads "{…} […]" on one line as the declaration indexed`);
  throw new Error(DECLARE_FIRST);
};
/** A formula's declaration: its first statement, the lines after it unread, so a slip further down
 * leaves what the formula declares as it is. */
export const declarationOf = (source: string): Declaration => declarationFrom(statementsOf(source, 1));

/** A formula's math.js lines: those after the lines its declaration ends on. */
export const bodyOf = (source: string): string => {
  const [first] = statementsOf(source, 1);
  return first === undefined ? source : source.split("\n").slice(first.end).join("\n");
};

// ─────────────────────────────────────────────────────────────── written

/** A value as a declaration writes it: JSON, spaced. */
const json = (value: unknown): string =>
  Array.isArray(value)
    ? `[${value.map(json).join(", ")}]`
    : value !== null && typeof value === "object"
      ? `{${Object.entries(value)
          .map(([key, v]) => `${JSON.stringify(key)}: ${json(v)}`)
          .join(", ")}}`
      : JSON.stringify(value);
/** A declaration as a formula starts with it: a property a line, and a seed or parameter a line. */
export const writeDeclaration = (declaration: Record<string, unknown>): string => {
  const line = ([key, value]: [string, unknown]) =>
    (key === "seeds" || key === "params") && value !== null && typeof value === "object"
      ? `  ${JSON.stringify(key)}: {\n${Object.entries(value)
          .map(([name, v]) => `    ${JSON.stringify(name)}: ${json(v)}`)
          .join(",\n")}\n  }`
      : `  ${JSON.stringify(key)}: ${json(value)}`;
  return `{\n${Object.entries(declaration).map(line).join(",\n")}\n}`;
};

const declarations = new Map<string, Declaration | null>();
/** A formula's declaration, or null where it can't be read (kept by its text). */
export const declared = (formula: string): Declaration | null => {
  let found = declarations.get(formula);
  if (found === undefined) {
    try {
      found = declarationOf(formula);
    } catch {
      found = null;
    }
    if (declarations.size > 500) declarations.clear();
    declarations.set(formula, found);
  }
  return found;
};
