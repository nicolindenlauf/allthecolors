/**
 * The language every manifest states its rules in, and reading it: a condition on one field's value,
 * or a formula (chain/formula.ts) over the fields (by id) and the helpers below. The same for a field's
 * rules, an option's, a step's and an operator's (on one of a conversion's two encodings), for what an
 * option locks, for what stands in for a field left unspecified and for what an operator reads. Nothing
 * here knows a field or an option by name: the helpers read what the building blocks say of themselves.
 */
import { COLOUR_MODELS, DIGITAL_ENCODINGS, IMAGE_STATES, TRANSFER_FUNCTIONS } from "../../blocks/registry.ts";
import { evaluate, namesIn } from "../chain/formula.ts";
import { neutralLight } from "../chain/space.ts";
import { chromaticityXyz, invert, mulVec, sameXy, transpose, type Mat3, type Xy } from "../linear.ts";
import { primariesXy, whiteXy } from "./measured.ts";
import { FIELD_IDS, type Condition, type FieldId, type Level, type Status, type Value, type Worked } from "./types.ts";

// ─────────────────────────────────────────────────────────────── helpers

/** Primaries' chromaticities, a set's or numbers given (measured.ts); null where none. */
const cornersOf = (value: unknown): Xy[] | null => {
  const found = primariesXy(value);
  return found === null ? null : [found.red, found.green, found.blue];
};
/** How much of each of three primaries a chromaticity is a mix of, together 1: none below 0 inside the
 * triangle they bound. */
const mixOf = (corners: Xy[], xy: Xy) => mulVec(invert(transpose(corners.map(chromaticityXyz) as Mat3)), chromaticityXyz(xy));

/** What formulas may call besides the language's own functions. */
export const HELPERS = {
  /** Whether an image state is a picture's (output- or original-referred), with a reference medium. */
  isPicture: (state: string) => IMAGE_STATES.get(state)?.picture === true,
  /** Whether a colour model's numbers are code values a digital encoding method stores. */
  isCoded: (model: string) => COLOUR_MODELS.get(model)?.coded === true,
  /** Whether a colour model or transfer function is absolute: its numbers cd/m² of their own. */
  isAbsolute: (id: string) => COLOUR_MODELS.get(id)?.absolute === true || TRANSFER_FUNCTIONS.get(id)?.absolute === true,
  /** Whether a digital encoding method holds values beyond 0 and 1: real numbers and floats do, and
   * integers with a scaling of their own. */
  isExtended: (id: string) => {
    const method = DIGITAL_ENCODINGS.get(id);
    return method !== undefined && (method.stores !== "integer" || typeof method.range === "object");
  },
  /** The luminance (cd/m²) a transfer function's neutral signal gives on a display of white Lw and black
   * Lb. */
  neutralLight: (transfer: string, signal: number, Lw: number, Lb: number) => neutralLight(TRANSFER_FUNCTIONS.of(transfer), signal, Lw, Lb),
  /** Whether two whites (a white's id, or its numbers) have the same chromaticity. */
  sameWhite: (a: string, b: string) => {
    const [x, y] = [whiteXy(a), whiteXy(b)];
    return x !== null && y !== null && sameXy(x, y);
  },
  /** Whether a gamut (primaries' id, or their numbers) lies within a colour space's primaries, a mix of
   * theirs with none below 0; true where either is none. */
  within: (gamut: string, primaries: string) => {
    const [inner, outer] = [cornersOf(gamut), cornersOf(primaries)];
    return inner === null || outer === null || inner.every((xy) => outer.some((corner) => sameXy(corner, xy)) || mixOf(outer, xy).every((part) => part >= 0));
  },
  /** Whether a white (a white's id, or its numbers) is a mix of a gamut's primaries, some of each: inside
   * the triangle they bound, so an RGB of theirs has it (RGB 1, 1, 1); true where either is none. */
  mixes: (gamut: string, white: string) => {
    const [corners, xy] = [cornersOf(gamut), whiteXy(white)];
    return corners === null || xy === null || mixOf(corners, xy).every((part) => part > 0);
  },
};

// ─────────────────────────────────────────────────────────────── formulas

const isFieldId = (id: string): id is FieldId => (FIELD_IDS as readonly string[]).includes(id);

const read = new Map<string, { fields: readonly FieldId[]; rest: readonly string[] }>();
/** The fields a formula reads. Throws where it names what is neither a field, a helper nor one of
 * `others`. */
export const formulaFields = (text: string, others: Readonly<Record<string, unknown>> = {}): readonly FieldId[] => {
  let found = read.get(text);
  if (found === undefined) {
    const names = namesIn(text);
    read.set(text, (found = { fields: names.filter(isFieldId), rest: names.filter((name) => !isFieldId(name) && !(name in HELPERS)) }));
  }
  const unknown = found.rest.filter((name) => !(name in others));
  if (unknown.length > 0) throw new Error(`${text}: names ${unknown.join(", ")}, neither a field nor a helper`);
  return found.fields;
};

/** The fields a rule reads. */
export const ruleFields = (rule: Condition): readonly FieldId[] => ("field" in rule ? [rule.field] : formulaFields(rule.formula));
/** The fields a value worked out from others reads. */
export const workedFields = ({ formula }: Worked): readonly FieldId[] => (formula === undefined ? [] : formulaFields(formula));

// ─────────────────────────────────────────────────────────────── reading

/** An encoding as rules read it: each field's value, and whether it can be told there. */
export type Reading = { value: (field: FieldId) => Value; known: (field: FieldId) => boolean };

/** A formula's value over an encoding's fields; `others`: what else it may name. */
export const formulaOver = (text: string, { value }: Pick<Reading, "value">, others: Readonly<Record<string, unknown>> = {}): unknown =>
  evaluate(text, { ...HELPERS, ...Object.fromEntries(formulaFields(text, others).map((field) => [field, value(field)])), ...others });

/** Whether a rule holds: true, false, or undefined where it can't be told (it reads a field that
 * can't be). */
export const holds = (rule: Condition, reading: Reading): boolean | undefined => {
  if (!ruleFields(rule).every(reading.known)) return undefined;
  if (!("field" in rule)) return Boolean(formulaOver(rule.formula, reading));
  const value = String(reading.value(rule.field));
  return (rule.in === undefined || rule.in.includes(value)) && (rule.notIn === undefined || !rule.notIn.includes(value));
};

/** A value worked out from others: undefined where it reads a field that can't be told, or is none. */
export const workedOut = (worked: Worked, reading: Reading): Value | undefined => {
  const { value, formula } = worked;
  if (formula === undefined) return value;
  if (!workedFields(worked).every(reading.known)) return undefined;
  const result = formulaOver(formula, reading);
  return typeof result === "number" ? result : String(result);
};

/** What a choice would be, from what is said of it chosen: whether it applies, whether it is against
 * a lock, and the issues it raises. */
export const statusOf = (applies: boolean, locked: boolean, issues: readonly { level: Level }[]): Status =>
  !applies
    ? "inapplicable"
    : locked
      ? "locked"
      : issues.some((issue) => issue.level === "invalid")
        ? "invalid"
        : issues.some((issue) => issue.level === "unusual")
          ? "unusual"
          : "ok";
