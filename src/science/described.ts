/**
 * What anything the app is made after a source says of itself, in one shape, so that the page's Science
 * section finds it with what it cites (science/cited.ts) and nothing lists it by hand:
 *
 * - a building block (blocks/define.ts), found by its file;
 * - a field, option or concept of a colour image encoding, a conversion or one of its steps, a
 *   terminology (science/encodings), found in their manifests;
 * - a method: code of the app's own made after a source that is no block (a matrix, a difference, how
 *   light is handed to the browser, the formulas' language), declared beside its code as its module's
 *   `METHODS` (in science/ or formulas/, where cited.ts looks for them).
 *
 * Where something else says the same (a value's doc, a setting), it cites the method's `cite`, so one
 * statement has one citation.
 */
import type { Cite, Texts } from "./encodings/types.ts";

/** At least one source: one without doesn't compile. */
export type Cited = readonly [Cite, ...Cite[]];

export type Described = {
  id: string;
  name: Texts;
  /** What it is, in a sentence or two, in the standard terminology. */
  definition: string;
  /** Its sources, each with how far it was checked against it. */
  cite: Cited;
};
