/**
 * Colour image encodings (ISO 22028-1:2016, 3.9): the manifests (fields, options, presets, concepts),
 * the terminologies they're named in, and reading an encoding against them.
 */
export * from "./types.ts";
export {
  alikeIn,
  FIELDS,
  fieldOf,
  fieldPath,
  fieldsOfGroup,
  GROUP_IDS,
  grouped,
  inapplicableBy,
  optionOf,
  isFieldId,
  isGiven,
  readingOf,
  resolved,
  takenOf,
  ungrouped,
} from "./fields.ts";
export { figuresOf, isAbsolute, type Figures } from "./figures.ts";
export { MEASURED_WORDS, measuredProblem, measuredText, measuredWords, numbersIn, primariesXy, whiteXy } from "./measured.ts";
export { intern, encodingKey, sameEncoding } from "./intern.ts";
export { DEFAULT_WHITE_LUMINANCE } from "./colour-space-encoding.ts";
export { PRESETS, fromPreset, type Preset } from "./presets.ts";
export { CONCEPTS } from "./concepts.ts";
export { TERMINOLOGY, textIn, hasOwn, capital, say, placeholders } from "./terminology.ts";
export { validate, applyLocks, choose, chooseEach, failing, optionStates, ruleProblem, settle } from "./validate.ts";
export { formulaFields, ruleFields, holds, statusOf, HELPERS } from "./rules.ts";
export * from "./convert.ts";
export { STEPS, HOPS, stepOf, hopOf, operatorsFor } from "./conversions.ts";
export * from "./hop.ts";
export type { Issue, FieldState, Validation, By } from "./validate.ts";
