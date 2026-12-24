/**
 * The shape of the colour image encoding manifests: every rule lives in them, and the code only reads
 * it. A colour image encoding (ISO 22028-1:2016, 3.9) is a value per field; each field's manifest says
 * what it is, where it applies, what stands in where it is left unspecified, and each of its options
 * what it requires, recommends and locks, with the sources behind every statement. The options are
 * building blocks (blocks/): a colour model, a set of primaries, a transfer function, …
 */
import type { Described } from "../described.ts";
import type { Checked, SourceKey } from "../sources.ts";

/** The terminologies texts come in: the standard one (ISO 22028-1, its gaps filled from CIE, ITU-R
 * and ICC) and three translations. */
export const TERMINOLOGIES = ["standard", "aces", "ocio", "resolve"] as const;
export type Terminology = (typeof TERMINOLOGIES)[number];

/** A text in each terminology: the standard one always, another only where that terminology has a
 * word of its own (else the standard one stands in). */
export type Texts = { standard: string } & Partial<Record<Exclude<Terminology, "standard">, string>>;

/** Where a statement comes from: a source, and where in it (a clause, a table, an entry). */
export type Cite = { source: SourceKey; at?: string } & Checked;

/** The fields of a colour image encoding, grouped as ISO 22028-1:2016 3.9 groups them (and the ICC's
 * colour encoding registry lists them). */
export const FIELD_IDS = [
  // colour space encoding (3.14)
  "colourModel",
  "primaries",
  "colourSpaceWhitePoint",
  "colourSpaceAdaptation",
  "colourSpaceWhiteLuminance",
  "transferFunction",
  "digitalEncodingMethod",
  // image state (3.25)
  "imageState",
  "adoptedWhiteLuminance",
  // reference viewing environment
  "imageBackground",
  "surround",
  "ambientIlluminance",
  "adaptedWhiteChromaticity",
  "adaptedWhiteLuminance",
  // reference medium
  "mediumWhiteLuminance",
  "mediumWhiteChromaticity",
  "mediumBlackLuminance",
  "colourGamut",
] as const;
export type FieldId = (typeof FIELD_IDS)[number];

export const GROUPS = ["colour space encoding", "image state", "reference viewing environment", "reference medium"] as const;
export type Group = (typeof GROUPS)[number];

/** A field's value: an option's id, a number in the field's unit, or null where it is unspecified
 * (as the ICC registry leaves some). */
export type Value = string | number | null;
export type Encoding = Record<FieldId, Value>;

/**
 * A condition on an encoding, in the one language every manifest states its rules in (rules.ts reads
 * them): on one field's value (`in` or `notIn` its options), or a formula in math.js syntax over the
 * fields (by id) and the helpers rules.ts gives formulas (isPicture, within, …). Its reason may name
 * fields and options as {field} and {field:option}, rendered in the viewer's terminology.
 */
export type Rule = FieldRule | FormulaRule;
export type FieldRule = FieldCondition & Reasoned;
export type FormulaRule = FormulaCondition & Reasoned;
type Reasoned = { reason: string; cite: readonly Cite[] };
/** What a rule checks, whoever states it (a manifest, or a generator of the library). */
export type Condition = FieldCondition | FormulaCondition;
type FieldCondition = { field: FieldId; in?: readonly string[]; notIn?: readonly string[] };
type FormulaCondition = { formula: string };

/** A value worked out from the encoding's other fields: a value of its own, or a formula's result
 * (in the rules' language). */
export type Worked = { value?: Value; formula?: string };

/** What stands in for a field left unspecified, and so whether it may be: in words, as the page
 * explains it (it may name fields and options as reasons do), and the value the calculations take,
 * worked out from the encoding's other fields (each as given, or as what stands in for it). No value
 * and no formula: no calculation reads it. */
export type Unset = Worked & { means: string; cite?: readonly Cite[] };

/** A field another one fixes: to a value, or to a formula's result; only `when` its rules hold. */
export type Lock = Worked & { field: FieldId; when?: readonly Rule[]; reason: string; cite: readonly Cite[] };

/** How much a broken rule matters: invalid (the calculations stop) or unusual (a warning). */
export type Level = "invalid" | "unusual";
/** What a choice (an option of a field, an operator of a step) would be, chosen: fine, doing nothing
 * there (it doesn't apply, or another operator performs its step), against a lock, breaking a rule, or
 * unusual. */
export type Status = "ok" | "inapplicable" | "locked" | "invalid" | "unusual";

/** One value of a choice field: a building block, or "none". */
export type Option = Described & {
  id: string;
  /** Its name in a list of names; its standard name unless given. */
  short?: string;
  /** Another field whose value it stands for (a gamut "its colour primaries"): the calculations take
   * that field's value, and where a lock moves that field, this one takes what it stood for, so it
   * keeps its meaning (validate.ts). */
  standsFor?: FieldId;
  /** Invalid without these: greyed out in menus, still selectable, the encoding flagged. */
  requires?: readonly Rule[];
  /** Valid without these, but unusual: a warning. */
  recommends?: readonly Rule[];
  /** Other fields it fixes: greyed out, showing the value and why. */
  locks?: readonly Lock[];
};

/** What a choice field takes as numbers besides its options (measured.ts): a white's chromaticity, three
 * real colours' bounding a gamut, or three primaries', which may be imaginary. */
export type Measured = "white" | "gamut" | "primaries";

/** A field of a colour image encoding. */
export type Field = Described & {
  id: FieldId;
  group: Group;
  value: "choice" | "luminance" | "illuminance";
  /** cd/m² or lux, for the number fields. */
  unit?: string;
  /** What a number field usually is, from and to: a slider's range (one past it is taken too). */
  usual?: readonly [number, number];
  /** When it applies at all: otherwise greyed out and ignored. */
  applies?: readonly Rule[];
  /** What stands in where it is left unspecified: only a field that has it may be. */
  unset?: Unset;
  /** Conditions on its own value. */
  requires?: readonly Rule[];
  recommends?: readonly Rule[];
  options?: readonly Option[];
  /** A choice field's chromaticities given as numbers, as a display's are measured, besides its options. */
  measured?: Measured;
};

/** A concept the glossary names that isn't a field or an option: hops, steps, stages. */
export type Concept = Described & { id: string };

// ─────────────────────────────────────────────────────────────── conversions

/** The steps a conversion between two colour image encodings takes between decoding and encoding,
 * in this order. */
export const STEP_IDS = ["chromaticAdaptation", "appearance", "toneMapping", "gamutMapping"] as const;
export type StepId = (typeof STEP_IDS)[number];

/** The conversions: the seeds into the working encoding (input), the working encoding into the
 * output (output), the output into your display (display), and between encodings of the same light
 * where nothing is to change but the numbers (exact). */
export const HOP_IDS = ["input", "output", "display", "exact"] as const;
export type HopId = (typeof HOP_IDS)[number];

/** A conversion's two encodings: the one converted from, and the one converted to. */
export type Side = "from" | "to";
/** A rule of a conversion: a rule read on one of its two encodings. */
export type HopRule = Rule & { side: Side };

/** What an operator takes besides the two encodings: a number, or one of its options. A number has a
 * default, or may be left unset: what stands in for it then is worked out from one of the encodings
 * (`label`: what leaving it so is called). */
export type OperatorParam = Described & { id: string; applies?: readonly HopRule[] } & (
    | ({ is: "number"; unit?: string; min?: number; max?: number } & (
        | { default: number; unset?: undefined }
        | { default?: undefined; unset: { side: Side; label: string; means: string; formula: string; cite?: readonly Cite[] } }
      ))
    | { is: "choice"; options: readonly (Described & { id: string })[]; default: string; unset?: undefined }
  );

/** A step of a conversion, and when it applies. */
export type Step = Described & { id: StepId; applies?: readonly HopRule[] };

/** Where a pipeline converts: what it converts, and whether it takes exact operators only. Which
 * operators it runs is a conversion of the library's choice (the exact one's, the app's own). */
export type Hop = Described & {
  id: HopId;
  /** Only exact operators (it goes there and back). */
  exactOnly: boolean;
};
