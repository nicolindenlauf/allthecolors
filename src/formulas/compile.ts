/**
 * A formula compiled and run: math.js lines after its declaration, the last one giving colour n.
 *
 * As Resolve grades in its timeline space, a formula works on the working encoding's numbers: its
 * seeds come to it there (the input conversion brought them in), and colour n is given there.
 *
 * Variables: the first seed's channels in the working encoding (r, g, b; l, c, h; i, ct, cp; …), every
 * seed by name (a colour), each parameter by name, n (0, 1, …), N (how many), prev (the colours so
 * far). Functions: the library's (rotateHue, bitrev, …: functions.ts), those the app brings
 * (native/: what needs the colours' insides, the view or a cache), and all of math.js.
 */
import { format, type MathNode } from "mathjs";
import type { Numbers } from "../science/chain/chain.ts";
import { conversionOf, convert, encodingName, isColour, makeColour, type Colour } from "../science/colour.ts";
import { curveAt, type Curve } from "../science/curve.ts";
import { itpIn, labOf } from "../science/delta-e.ts";
import { channelsOf, decode, figuresOf, hueIndexOf, turn, type Encoding } from "../science/encodings/index.ts";
import { check, isReal } from "./check.ts";
import { channelNames, declarationFrom, paramValue, type Declaration, type ParamValue } from "./declaration.ts";
import { NO_FUNCTIONS, type Functions } from "./functions.ts";
import { changesInPlace, COUNT, OFF_LIMITS, RANDOM, runningWith, statementsOf, texOfLines } from "./math.ts";
import type { ViewOutput } from "./native/define.ts";

export type RunInput = {
  /** The seeds, in the declaration's order, in the working encoding. */
  seeds: Colour[];
  /** Every parameter by name, N (how many colours) among them: each the declared default where not
   * given. */
  params: Record<string, ParamValue>;
  /** The encoding it works in: the pipeline's working encoding. */
  working: Encoding;
  /** Where the view sends its colours: grid() samples what its display can be sent, farthest()
   * measures what it shows. */
  output: ViewOutput;
  /** Told what a function says of what it gives (Running.note). */
  note?: (text: string) => void;
};

/** A formula compiled: its declaration, its lines written out (TeX), and `run`. */
export type Compiled = { declaration: Declaration; tex: string; run: (input: RunInput) => Colour[] };

const describe = (value: unknown) =>
  value === undefined ? "nothing" : typeof value === "number" ? `the number ${+value.toFixed(4)}` : format(value, 4).slice(0, 60);

/** Colour n of the last line's value: the working encoding's channels, or a colour (converted to it). */
const toWorking = (value: unknown, out: Encoding): Colour | null => {
  if (isColour(value)) return convert(value, out);
  if (!Array.isArray(value) || value.length !== channelsOf(out).length || !value.every(isReal)) return null;
  const hue = hueIndexOf(out);
  return makeColour(
    out,
    value.map((v: number, i) => (i === hue ? turn(v) : v)),
  );
};

/** What is measured of a colour, worked out once, the first time it is asked for; `ready`: what every
 * colour of a run shares, likewise. */
const measured = (ready: () => (colour: Colour) => Numbers): ((colour: Colour) => Numbers) => {
  const known = new WeakMap<Colour, Numbers>();
  let of: ReturnType<typeof ready> | undefined;
  return (colour) => {
    let v = known.get(colour);
    if (v === undefined) known.set(colour, (v = (of ??= ready())(colour)));
    return v;
  };
};
/** Colours in ICtCp as ΔE ITP compares them, beside the working encoding's adopted white, as a view's ΔE
 * ITP is beside its output's. */
const comparedIn = (working: Encoding) =>
  measured(() => {
    const itp = itpIn(working);
    return (colour) => itp(decode(working, convert(colour, working).coords));
  });
/** Colours in CIELAB as the view's display shows them, as Glasbey et al. measure theirs (their
 * annex 1): through the output conversion, then over what the display's codes span, the corners of the
 * cube grid() samples: L* 0 the light of its code 0 (as sRGB's black is L* 0 in theirs), 100 its
 * medium's white; adapted to D50 by Bradford. */
const shownIn = (working: Encoding, { encoding, choice }: ViewOutput) =>
  measured(() => {
    const out = conversionOf("output", working, encoding, choice);
    const { seenAt, black, medium } = figuresOf(encoding);
    const lab = labOf(seenAt, black, medium.white);
    return (colour) => lab(decode(encoding, out.go(convert(colour, working).coords)));
  });

/** The names a statement reads and those it sets: a function's its body reads, its arguments aside,
 * and an assignment's its value and index read (x[i] = … reads x too). Everything a nested one sets
 * too, so nothing it changes is missed. */
const effectOf = (node: MathNode): { reads: Set<string>; sets: Set<string> } => {
  type Named = MathNode & { name?: string; params?: string[]; expr?: MathNode; object?: Named; index?: MathNode | null; value?: MathNode };
  const n = node as Named;
  const symbols = (of: MathNode | undefined) => (of === undefined ? [] : of.filter((x) => x.type === "SymbolNode").map((x) => (x as Named).name!));
  const sets = new Set(
    node
      .filter((x) => x.type === "AssignmentNode" || x.type === "FunctionAssignmentNode")
      .flatMap((x) => {
        const a = x as Named;
        if (a.type === "FunctionAssignmentNode") return [a.name!];
        let root = a.object;
        while (root !== undefined && root.type !== "SymbolNode") root = root.object;
        return root === undefined ? [] : [root.name!];
      }),
  );
  if (n.type === "FunctionAssignmentNode") {
    const own = new Set(n.params);
    return { reads: new Set(symbols(n.expr).filter((name) => !own.has(name))), sets };
  }
  // A plain one (math.js gives it no index: null) reads only its value.
  if (n.type === "AssignmentNode" && n.object?.type === "SymbolNode" && !n.index) return { reads: new Set(symbols(n.value)), sets };
  return { reads: new Set(symbols(node)), sets };
};

/**
 * Which of a formula's lines (after its declaration) vary from colour to colour; the others give the
 * same every time, so they run once per palette. Every colour runs the lines in their order, as
 * written; a line runs once only where that changes nothing: it isn't the last (colour n), reads
 * nothing that varies (n, prev, math.js's random functions, what a varying line sets: a function's
 * too, through what its body reads), reads nothing a line at or after it sets (the next colour would
 * see that), and sets nothing another line sets too. What varies is what these let through, worked
 * out until it settles.
 *
 * Names tell what a line reads only where no list changes in place: x[i] = … changes the list every
 * name holding it sees (y = x, a function's argument), so a formula that changes one, or calls a
 * function of the library's that may (`impure`: it changes one or calls random), runs every line for
 * every colour.
 */
const varyingOf = (body: readonly MathNode[], impure: ReadonlySet<string>): boolean[] => {
  const effects = body.map(effectOf);
  if (body.some(changesInPlace) || effects.some(({ reads }) => [...reads].some((name) => impure.has(name)))) return body.map(() => true);
  const setters = new Map<string, number>();
  for (const { sets } of effects) for (const name of sets) setters.set(name, (setters.get(name) ?? 0) + 1);
  const varying = effects.map(
    ({ reads, sets }, i) =>
      i === body.length - 1 ||
      [...reads].some((name) => effects.slice(i).some((later) => later.sets.has(name))) ||
      [...sets].some((name) => setters.get(name)! > 1),
  );
  const varies = new Set(["n", "prev", ...RANDOM]);
  for (let settled = false; !settled;) {
    settled = true;
    effects.forEach(({ reads, sets }, i) => {
      if (!varying[i] && [...reads].some((name) => varies.has(name))) {
        varying[i] = true;
        settled = false;
      }
      if (varying[i])
        for (const name of sets)
          if (!varies.has(name)) {
            varies.add(name);
            settled = false;
          }
    });
  }
  return varying;
};

/** Compiles formula text, calling the library's `functions`: lines that give the same for every colour
 * run once per palette (varyingOf), the others once per colour, all in their order. Throws math.js's
 * message, at its line, where it doesn't parse. */
export const compileFormula = (source: string, functions: Functions = NO_FUNCTIONS): Compiled => {
  const statements = statementsOf(source);
  if (statements.length === 0) throw new Error("Enter a formula: a declaration, then math.js lines.");
  const declaration = declarationFrom(statements);
  const rest = statements.slice(1);
  const body = rest.map((s) => s.node);
  if (!body.length) throw new Error("after the declaration, give colour n, e.g. rotateHue(seed, n * 360 / phi^2)");
  const varying = varyingOf(body, functions.impure);
  const steps = rest.map(({ node, line }, i) => ({ code: node.compile(), varying: varying[i], line }));
  const tex = texOfLines(body, "c_n");

  const run = ({ seeds, params, working, output, note = () => {} }: RunInput): Colour[] => {
    const first = convert(seeds[0], working);
    const scope: Record<string, unknown> = {
      // What formulas can't call, hiding math.js's own.
      ...OFF_LIMITS,
      // The library's functions, under the formula's own names (a seed or parameter of a function's
      // name hides it).
      ...functions.scope,
      ...Object.fromEntries(channelsOf(working).map(({ id }, i) => [id, first.coords[i]])),
      ...Object.fromEntries(declaration.seeds.map((seed, i) => [seed.name, seeds[i]])),
      // A curve is a function of x (each of a list's, for a list).
      ...Object.fromEntries(
        declaration.params.map((p) => {
          const value = paramValue(p, params[p.name]);
          if (p.kind === "number") return [p.name, value];
          const at = (x: unknown): unknown => (Array.isArray(x) ? x.map(at) : curveAt(value as Curve, check<number>(p.name, x, isReal, "x is a number")));
          return [p.name, at];
        }),
      ),
      // Its own list: one the formula changes changes no one else's.
      seeds: [...seeds],
      n: 0,
      prev: [],
    };
    const count = scope[COUNT] as number;
    const evaluate = (step: (typeof steps)[number], n: number | null) => {
      try {
        return step.code.evaluate(scope);
      } catch (e) {
        throw new Error(`${steps.length > 1 ? `line ${step.line}, ` : ""}${n === null ? "" : `n = ${n}: `}${(e as Error).message}`);
      }
    };
    return runningWith({ working, output, itp: comparedIn(working), shown: shownIn(working, output), note }, () => {
      const colours: Colour[] = [];
      for (let n = 0; n < count; n++) {
        scope.n = n;
        scope.prev = colours.slice();
        let value: unknown;
        // The first colour runs every line; the next ones those that vary, in their order.
        for (const step of steps) if (n === 0 || step.varying) value = evaluate(step, step.varying ? n : null);
        const colour = toWorking(value, working);
        if (colour === null)
          throw new Error(
            `n = ${n} gave ${describe(value)}: the last line must give ${channelNames(working)} (${encodingName(working)}, the working encoding) or a colour`,
          );
        colours.push(colour);
      }
      return colours;
    });
  };
  return { declaration, tex, run };
};
