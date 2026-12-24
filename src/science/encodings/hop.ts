/**
 * Running a conversion between two colour image encodings: decode, chromatic adaptation, viewing
 * condition compensation, tone mapping, gamut mapping, encode, store, each step by the operator chosen
 * for it. The operators are building blocks, data (blocks/define.ts): each step a space the light goes
 * into, a chain of elements there, and the space it comes out of. Here is what runs them all: which
 * step applies, by the manifests' rules; the light between the steps (absolute XYZ, cd/m²); and how far
 * each step moved a colour. Between two encodings alike in all the conversion reads of them there is
 * nothing to convert: no step applies, and a colour's numbers stay as they are (as OCIO converts nothing
 * between colour spaces of one equality group).
 */
import type { Does, Operator } from "../../blocks/define.ts";
import { COLOUR_MODELS, OPERATORS, PRIMARIES, TRANSFER_FUNCTIONS } from "../../blocks/registry.ts";
import { chainOf, linked, namesWithin, undone, type Link, type Numbers } from "../chain/chain.ts";
import { withLet } from "../chain/curve.ts";
import { evaluate, namesIn, type Names } from "../chain/formula.ts";
import { frameIn, namedBy, nameThem, readOf, seenIn, type Space } from "../chain/space.ts";
import { deltaEitp, itpOf } from "../delta-e.ts";
import { adaptation, mulVec, onWhite, rgbToXyz, sameXy, transpose, xyToXYZ, type Vec3, type Xy } from "../linear.ts";
import { hopOf, operatorsFor, stepOf } from "./conversions.ts";
import { decode, encode, store } from "./convert.ts";
import { alikeIn, fieldOf, readingOf, resolved } from "./fields.ts";
import { figuresOf, type Figures } from "./figures.ts";
import { formulaOver, HELPERS, holds, statusOf } from "./rules.ts";
import { FIELD_IDS, STEP_IDS, type Cite, type Encoding, type HopId, type HopRule, type Level, type OperatorParam, type Side, type StepId } from "./types.ts";

// ─────────────────────────────────────────────────────────────── choices

/** The operator chosen for each step of a conversion, and what its operators take (a number, or an
 * option's id; none for what is left unset). */
export type HopChoice = Record<StepId, string> & { params?: Readonly<Record<string, number | string>> };

/** What an operator takes, as chosen: else its default; undefined where it is left unset. */
const paramOf = (choice: HopChoice, operator: Operator, id: string): number | string | undefined =>
  choice.params?.[id] ?? operator.params?.find((p) => p.id === id)?.default;

/** Why a value an operator takes can't be taken: a number outside its range (or none), an option it
 * doesn't have; null where it can. */
const paramProblem = (p: OperatorParam, value: number | string | undefined): string | null => {
  if (p.is === "choice") return p.options.some((o) => o.id === value) ? null : `${p.name.standard} has no option ${String(value)}`;
  if (value === undefined && p.unset !== undefined) return null;
  const unit = p.unit === undefined ? "" : ` ${p.unit}`;
  if (typeof value !== "number" || !Number.isFinite(value)) return `${p.name.standard} must be a number${unit}`;
  if ((p.min !== undefined && value < p.min) || (p.max !== undefined && value > p.max))
    return `${p.name.standard} must be from ${p.min ?? "−∞"} to ${p.max ?? "∞"}${unit}`;
  return null;
};

// ─────────────────────────────────────────────────────────────── checking

/** Whether a rule of a conversion holds, read on its side (as validate reads an encoding): undefined
 * where it can't be told there. */
export const hopHolds = (rule: HopRule, from: Encoding, to: Encoding): boolean | undefined => holds(rule, readingOf(rule.side === "from" ? from : to));

/** What a conversion's operators break; `side`: whose fields a reason names, a rule's. */
export type HopIssue = { level: Level; step: StepId; operator: string; reason: string; side?: Side; cite: readonly Cite[] };
/** A step of a conversion: whether it applies between the two encodings (and the reason it doesn't),
 * and the operator performing it where another step's operator does. */
export type StepState = { applies: boolean; because?: string; performedBy?: string };
/** `identical`: the two encodings are alike in all the conversion reads of them, so it has nothing to
 * do: no step applies, and a colour's numbers stay as they are. */
export type HopCheck = { steps: Record<StepId, StepState>; issues: HopIssue[]; valid: boolean; identical: boolean };

const said = ({ reason, side, cite }: HopRule) => ({ reason, side, cite });
/** Why no step applies between two encodings alike in all a conversion reads of them. */
const SAME = "the two encodings are the same in all a conversion reads of them";

const namedInSpace = (space: Space | undefined) =>
  space === undefined ? [] : namedBy(COLOUR_MODELS.of(space.colourModel), TRANSFER_FUNCTIONS.get(space.transferFunction) ?? null);
/** Every name an operator's formulas read, those of the spaces it works in among them. */
const namedByOperator = (operator: Operator): readonly string[] => {
  const { undoes, reads, steps, let: names } = operator;
  if (undoes !== undefined) return namedByOperator(undoes.operator);
  return [
    ...[reads?.from, reads?.to].flatMap((side) => Object.values(side ?? {}).flatMap(namesIn)),
    ...Object.values(steps ?? {}).flatMap((does) => [...namedInSpace(does.in), ...namedInSpace(does.out), ...namesWithin(does.do, names)]),
  ];
};
/** The fields a conversion reads whose formulas name these: all, but of the viewing environment's light
 * only what they name. */
const fieldsRead = (named: ReadonlySet<string>) =>
  FIELD_IDS.filter((id) => fieldOf(id).group !== "reference viewing environment" || fieldOf(id).value === "choice" || named.has(id));

/** What the manifests say of a conversion: which steps apply, which another operator performs, and
 * which rules the chosen operators break. `hopId`: where it runs; null for a conversion of the library
 * itself, which runs wherever it is chosen (never the exact conversion, which no setting chooses).
 * Between two encodings alike in all it reads of them (one of which nothing is known, a conversion's
 * end not yet chosen, is like none), nothing: a colour's numbers are already what they are in the
 * other. */
export const checkHop = (hopId: HopId | null, from: Encoding, to: Encoding, choice: HopChoice): HopCheck => {
  const hop = hopId === null ? null : hopOf(hopId);
  const steps = {} as Record<StepId, StepState>;
  const issues: HopIssue[] = [];
  for (const id of STEP_IDS) {
    const failed = (stepOf(id)?.applies ?? []).find((rule) => hopHolds(rule, from, to) === false);
    steps[id] = failed === undefined ? { applies: true } : { applies: false, because: failed.reason };
  }
  // An operator performing other steps takes them over, where it applies itself.
  for (const id of STEP_IDS) {
    const operator = OPERATORS.get(choice[id]);
    if (operator === undefined || !steps[id].applies || steps[id].performedBy !== undefined) continue;
    for (const other of operator.performs.slice(1)) if (other !== id) steps[other] = { ...steps[other], performedBy: operator.id };
  }
  const running = STEP_IDS.flatMap((id) => (steps[id].applies && steps[id].performedBy === undefined ? (OPERATORS.get(choice[id]) ?? []) : []));
  const models = [from, to].map((e) => COLOUR_MODELS.get(e.colourModel));
  if (models.every((model) => model !== undefined)) {
    const named = new Set([
      ...models.flatMap((model, i) => namedBy(model, TRANSFER_FUNCTIONS.get([from, to][i].transferFunction) ?? null)),
      ...running.flatMap(namedByOperator),
    ]);
    if (alikeIn(from, to, fieldsRead(named))) {
      for (const id of STEP_IDS) steps[id] = { applies: false, because: SAME };
      return { steps, issues, valid: true, identical: true };
    }
  }
  for (const id of STEP_IDS) {
    if (!steps[id].applies || steps[id].performedBy !== undefined) continue;
    const operator = OPERATORS.get(choice[id]);
    if (operator === undefined || operator.performs[0] !== id) {
      const step = stepOf(id)!;
      issues.push({ level: "invalid", step: id, operator: choice[id], reason: `${choice[id]} isn't an operator of ${step.name.standard}`, cite: step.cite });
      continue;
    }
    if (hop?.exactOnly && !operator.exact)
      issues.push({ level: "invalid", step: id, operator: operator.id, reason: `The ${hop.name.standard} takes exact operators only`, cite: hop.cite });
    for (const rule of operator.requires ?? [])
      if (hopHolds(rule, from, to) === false) issues.push({ level: "invalid", step: id, operator: operator.id, ...said(rule) });
    for (const rule of operator.recommends ?? [])
      if (hopHolds(rule, from, to) === false) issues.push({ level: "unusual", step: id, operator: operator.id, ...said(rule) });
    // What it takes, where it takes it: within its range, one of its options.
    for (const p of operator.params ?? []) {
      if ((p.applies ?? []).some((rule) => hopHolds(rule, from, to) === false)) continue;
      const problem = paramProblem(p, paramOf(choice, operator, p.id));
      if (problem !== null) issues.push({ level: "invalid", step: id, operator: operator.id, reason: problem, cite: p.cite });
    }
  }
  return { steps, issues, valid: issues.every((issue) => issue.level !== "invalid"), identical: false };
};

/** What each operator a step offers would be, chosen in this conversion: it does nothing where the
 * step doesn't apply or another operator performs it (`because` says which). */
export const operatorStates = (hopId: HopId | null, from: Encoding, to: Encoding, choice: HopChoice, step: StepId) =>
  operatorsFor(step).map((operator) => {
    const { id } = operator;
    const { steps, issues } = checkHop(hopId, from, to, { ...choice, [step]: id });
    const mine = issues.filter((issue) => issue.operator === id);
    const { applies, because, performedBy } = steps[step];
    const byAnother = performedBy !== undefined && performedBy !== id;
    return {
      operator,
      status: statusOf(applies && !byAnother, false, mine),
      issues: mine,
      because: because ?? (byAnother ? `${OPERATORS.get(performedBy)?.name.standard ?? performedBy} performs it` : undefined),
    };
  });

// ─────────────────────────────────────────────────────────────── an operator's steps

/** One side of an operator's run: an encoding, its figures, the white its light is seen at there, and the
 * chromaticity its own greys have in that light: the same, but where light is kept unadapted. */
type End = { encoding: Encoding; figures: Figures; on: Xy; neutral: Xy };
type Ends = Record<Side, End>;
/** What an operator runs between: the two ends; what it takes; and the light of the corners of the gamut
 * converted from, as the medium converted to would show them. */
type Between = Ends & { params: Readonly<Record<string, number | string>>; corners?: readonly Vec3[] };
/** A step made ready: what it says it does, and its way from light to light; null: light stays exactly
 * as it is. */
type Made = { label: string; link: Link | null };

/** The encoding whose terms light is in as it comes to a step, and as it leaves it: tone mapping takes it
 * from the one's to the other's. */
const TERMS: Record<StepId, readonly [Side, Side]> = {
  chromaticAdaptation: ["from", "from"],
  appearance: ["from", "from"],
  toneMapping: ["from", "to"],
  gamutMapping: ["to", "to"],
};

/** What an operator's formulas and labels name: what it reads of the two encodings, what it takes, and
 * the numbers it names of these (`names`, as its chains take them). */
const namedFor = (operator: Operator, { from, to, params }: Between): { scope: Record<string, unknown>; names: Names } => {
  const read = ({ encoding, figures }: End, formulas: Readonly<Record<string, string>> = {}) =>
    Object.entries(formulas).map(([name, text]) => [name, formulaOver(text, readingOf(encoding), { ...params, valuesBlack: figures.black })]);
  const scope: Record<string, unknown> = { ...params, ...Object.fromEntries([...read(from, operator.reads?.from), ...read(to, operator.reads?.to)]) };
  const names = withLet(
    nameThem(Object.fromEntries(Object.entries(scope).filter((entry): entry is [string, number] => typeof entry[1] === "number"))),
    operator.let,
  );
  for (const [name, { known }] of Object.entries(names.values)) if (known !== undefined) scope[name] ??= known;
  return { scope, names };
};

/** A number in a label, to four significant digits. */
const short = (v: number) => String(+v.toPrecision(4));
const filled = (label: string, scope: Record<string, unknown>) =>
  label.replace(/\$\{([^}]*)\}/g, (_, formula: string) => {
    const value = evaluate(formula, { ...HELPERS, ...scope });
    return typeof value === "number" ? short(value) : String(value);
  });
const mediumText = ({ encoding, figures }: End) => {
  const gamut = PRIMARIES.get(resolved(encoding, "colourGamut"));
  return `${gamut === undefined ? "measured primaries" : (gamut.short ?? gamut.name.standard)}, ${short(figures.black)} to ${short(figures.medium.white)} cd/m²`;
};

/** A step that takes light into a space, through a chain there and back out. */
const linkOf = ({ in: into, out = into, do: chain }: Does, step: StepId, names: Names, between: Between): Link | null => {
  if (into === undefined || out === undefined) return chain.length === 0 ? null : chainOf(chain, { names }).link;
  const [comes, leaves] = TERMS[step];
  const sideOf = (side: Side, terms: Side) => ({ ...between[side].figures, seenAt: between[side].on, neutral: between[terms].neutral });
  const [there, back] = [sideOf(comes, comes), sideOf("to", leaves)];
  const [entered, left] = [frameIn(into, there, names), frameIn(out, back, names)];
  if (chain.length === 0 && readOf(entered) === readOf(left)) return null;
  const { link, context } = seenIn(entered, between.corners);
  const { gamut, medium } = between.to.figures;
  const inside = chainOf(chain, {
    ...context,
    names: { values: { ...context.names.values, ...names.values }, curves: { ...context.names.curves, ...names.curves }, functions: context.names.functions },
    around:
      gamut === null
        ? undefined
        : { into: (space) => linked([undone(link), seenIn(frameIn(space, there, names)).link]), gamut: onWhite(gamut, medium.whitePoint) },
  });
  return linked([link, inside.link, undone(seenIn(left).link)]);
};

const xyText = ([x, y]: Xy) => `(${short(x)}, ${short(y)})`;
/** Where a step finds nothing to do between these two encodings, its label says so. */
const nothing = (label: string, link: Link | null): Made => ({ label: link === null ? `${label}: nothing to change` : label, link });

/** An operator's own step and those it performs besides, between two encodings. */
const stepsOf = (operator: Operator, between: Between): Partial<Record<StepId, Made>> => {
  const { from, to } = between;
  if (operator.undoes !== undefined) {
    // The operator it undoes, run the other way: from what it gave to what it was given.
    const { operator: base, label } = operator.undoes;
    const swapped = { ...between, from: to, to: from };
    const made = stepsOf(base, swapped);
    const links = STEP_IDS.flatMap((id) => made[id]?.link ?? []);
    return { [operator.performs[0]]: nothing(filled(label, namedFor(base, swapped).scope), links.length === 0 ? null : undone(linked(links))) };
  }
  if (operator.cones !== undefined) {
    const { cones, name } = operator;
    if (cones === null) return { chromaticAdaptation: { label: "None: the light kept", link: null } };
    const matrix = sameXy(from.on, to.on) ? null : [adaptation(cones, from.on, to.on), adaptation(cones, to.on, from.on)];
    const link = matrix === null ? null : { go: (v: Numbers) => mulVec(matrix[0], v), back: (v: Numbers) => mulVec(matrix[1], v) };
    return { chromaticAdaptation: nothing(`${name.standard}, white ${xyText(from.on)} → ${xyText(to.on)}`, link) };
  }
  const { scope, names } = namedFor(operator, between);
  return Object.fromEntries(
    Object.entries(operator.steps).map(([id, does]): [string, Made] => {
      const link = linkOf(does, id as StepId, names, between);
      const label = filled(does.label, scope) + (does.in?.onMedium ? ` (${mediumText(to)})` : "");
      return [id, does.in === undefined ? { label, link } : nothing(label, link)];
    }),
  );
};

/** The corners of the gamut a conversion comes from (a picture's medium's, a scene's primaries), as light
 * at the medium converted to: adapted as the conversion adapts its light, from that medium's black to its
 * white. None where it has no primaries. */
const cornersOf = ({ figures: from }: End, { figures: to }: End, adapt: Link | null): Vec3[] | undefined => {
  const [gamut, white] = from.picture ? [from.gamut, from.medium.whitePoint] : [from.primaries, from.white];
  if (gamut === null) return undefined;
  const lights = transpose(rgbToXyz(onWhite(gamut, white))).map((light) => adapt?.go(light) ?? light);
  const luminance = lights.reduce((sum, light) => sum + light[1], 0);
  const at = xyToXYZ(to.medium.whitePoint);
  return lights.map((light) => light.map((c, i) => to.black * at[i] + ((to.medium.white - to.black) * c) / luminance) as Vec3);
};

// ─────────────────────────────────────────────────────────────── running

/** A colour at a step: its light as the step left it (absolute XYZ, cd/m²), and how far the step moved it
 * (ΔE ITP, relative to the white it is seen beside: a just noticeable difference is about 1). */
export type Trace = { light: Vec3; moved: number };
/** What a conversion did to a colour: the colour after each step, and how far the encoding converted to,
 * storing it, then moved it (its bit depth, its range, what its transfer function holds). */
export type ConversionRecord = { steps: Record<StepId, Trace>; stored: number };
/** A colour through a conversion: its numbers in the encoding converted to, and the conversion's record
 * of it. */
export type Converted = { coords: Numbers; record: ConversionRecord };
/** A step as it ran, the same for every colour: what it says it did, and whose adapted white its light is
 * then on, and whose terms it is in. */
export type StepRun = { label: string; white: Side; terms: Side };
/** A conversion made ready for colours: its two encodings, what the manifests say of it, its steps, and
 * its ways through. */
export type Conversion = {
  hop: HopId;
  from: Encoding;
  to: Encoding;
  check: HopCheck;
  steps: Record<StepId, StepRun>;
  /** A colour's numbers in the encoding converted to. */
  go: (coords: Numbers) => Numbers;
  /** The same from light, which the encoding converted from sees as its own. */
  goLight: (light: Vec3) => Numbers;
  /** The same, with what each step did. */
  run: (coords: Numbers) => Converted;
  runLight: (light: Vec3) => Converted;
  /** The way back: the numbers in the encoding converted from (unrounded) that come out as this light, each
   * step undone, the last first. */
  undoLight: (light: Vec3) => Numbers;
};

/** Prepares a conversion from one encoding to another with the operators chosen. `quantise`: stored as
 * the digital encoding method of the encoding converted to holds numbers (not where the conversion must
 * be exact both ways). */
export const planHop = (hopId: HopId, from: Encoding, to: Encoding, choice: HopChoice, { quantise = true }: { quantise?: boolean } = {}): Conversion => {
  const check = checkHop(hopId, from, to, choice);
  const { identical } = check;
  const [source, target] = [figuresOf(from), figuresOf(to)];
  const made: Partial<Record<StepId, Made>> = {};
  const steps = {} as Record<StepId, StepRun>;
  let [white, terms]: Side[] = identical ? ["to", "to"] : ["from", "from"];
  for (const id of STEP_IDS) {
    const { applies, because, performedBy } = check.steps[id];
    const operator = OPERATORS.get(choice[id]);
    if (applies && performedBy === undefined && operator !== undefined) {
      // Light is on the white converted to once it is adapted: an operator performing that too starts
      // from the other.
      const adapts = operator.performs.includes("chromaticAdaptation");
      const unadapted = adapts || OPERATORS.get(choice.chromaticAdaptation)?.cones === null;
      const ends: Ends = {
        from: { encoding: from, figures: source, on: (adapts ? source : target).seenAt, neutral: (unadapted ? source : target).seenAt },
        to: { encoding: to, figures: target, on: target.seenAt, neutral: target.seenAt },
      };
      const params = Object.fromEntries(
        (operator.params ?? []).map((p) => [
          p.id,
          paramOf(choice, operator, p.id) ?? (formulaOver(p.unset!.formula, readingOf(p.unset!.side === "from" ? from : to)) as number),
        ]),
      );
      Object.assign(made, stepsOf(operator, { ...ends, params, corners: cornersOf(ends.from, ends.to, made.chromaticAdaptation?.link ?? null) }));
      if (adapts) white = "to";
      if (operator.performs.includes("toneMapping")) terms = "to";
    }
    const performer = performedBy === undefined ? undefined : (OPERATORS.get(performedBy)?.name.standard ?? performedBy);
    const without = performer === undefined ? `Not applicable${because === undefined ? "" : `: ${because}`}` : `Performed by ${performer}`;
    steps[id] = { label: made[id]?.label ?? without, white, terms };
  }

  // ΔE ITP's terms for light on either white, relative to either's diffuse white.
  const itps = new Map<string, (light: Numbers) => Numbers>();
  const itpAt = (on: Side, relativeTo: Side) => {
    const key = `${on} ${relativeTo}`;
    let itp = itps.get(key);
    if (itp === undefined) {
      const figures = { from: source, to: target };
      itps.set(key, (itp = itpOf(figures[on].seenAt, figures[relativeTo].adoptedLuminance, target.adoptedLuminance)));
    }
    return itp;
  };
  const stored = (light: Numbers): Numbers => {
    const coords = encode(to, light);
    return quantise ? store(to, coords) : coords;
  };
  const goLight = (light: Vec3): Numbers => stored(STEP_IDS.reduce<Numbers>((lit, id) => made[id]?.link?.go(lit) ?? lit, light));
  const runLight = (light: Vec3): Converted => {
    const traces = {} as Record<StepId, Trace>;
    let [on, relativeTo]: Side[] = identical ? ["to", "to"] : ["from", "from"];
    let [lit, seen] = [light as Numbers, itpAt(on, relativeTo)(light)];
    for (const id of STEP_IDS) {
      const { white, terms } = steps[id];
      const link = made[id]?.link ?? null;
      let moved = 0;
      if (link !== null || white !== on || terms !== relativeTo) {
        lit = link?.go(lit) ?? lit;
        [on, relativeTo] = [white, terms];
        const now = itpAt(on, relativeTo)(lit);
        [moved, seen] = [deltaEitp(seen, now), now];
      }
      traces[id] = { light: lit as Vec3, moved };
    }
    const coords = stored(lit);
    return { coords, record: { steps: traces, stored: deltaEitp(seen, itpAt(on, relativeTo)(decode(to, coords))) } };
  };
  // Into the same encoding a colour's numbers are already what they are: none of them changes.
  const asItIs = (coords: Numbers): Converted => {
    const light = decode(from, coords);
    return { coords, record: { steps: Object.fromEntries(STEP_IDS.map((id) => [id, { light, moved: 0 }])) as Record<StepId, Trace>, stored: 0 } };
  };
  return {
    hop: hopId,
    from,
    to,
    check,
    steps,
    go: (coords) => (identical ? coords : goLight(decode(from, coords))),
    goLight,
    run: (coords) => (identical ? asItIs(coords) : runLight(decode(from, coords))),
    runLight,
    undoLight: (light) =>
      encode(
        from,
        STEP_IDS.reduceRight<Numbers>((lit, id) => made[id]?.link?.back(lit) ?? lit, light),
      ),
  };
};
