/**
 * What the app adds to corollary's declarations, on the page and in the workers alike: its kinds (a
 * setting, whatever its type; a stage of a palette, an encoding, a conversion's choice, ΔE ITP, a
 * formula's declaration, a diagram), and what it attaches to slots, items and groups. No React here.
 */
import type { AppKindFacts, Language } from "@nico.lindenlauf/corollary";
import type { Declaration } from "../formulas/index.ts";
import type { ConversionPart, FamilyId, Setting, WhenUnset } from "../library/schema.ts";
import type { Encoding, HopChoice, Texts } from "../science/encodings/index.ts";
import type { Deltas, Stage, StepView } from "../science/pipeline.ts";
import type { Link } from "../science/sources.ts";
import type { DiagramValue } from "./refs.ts";
export type { Link };

declare module "@nico.lindenlauf/corollary" {
  interface Kinds {
    /** A setting of an item (library/schema.ts): what its type says it takes. */
    setting: unknown;
    /** A palette at a stage of the pipeline; in a step's row under it, that step of the conversion
     * making it: each colour as the step left it. */
    stage: Stage | StepView;
    /** A colour image encoding: every field, as chosen. */
    encoding: Encoding;
    /** A conversion's operators, a step each, and the numbers they take. */
    hop: HopChoice;
    deltas: Deltas;
    declaration: Declaration;
    /** A diagram, of whichever type (diagrams/). */
    diagram: DiagramValue;
  }
  interface SlotMeta {
    title: string;
    /** Its title in each terminology (standard, ACES, OCIO, Resolve), where it has words of its own. */
    terms?: Texts;
    /** What it is, in a sentence. */
    note?: string;
    /** Its formula written out (KaTeX). */
    tex?: string | string[];
    /** Where its method is published. */
    sources?: Link[];
    /** What Resolve calls it, where Resolve has it. */
    resolve?: string;
    /** The setting it is, its path in its item, and the key it is kept at (library/paths.ts). In the
     * Views table, a setting of the row's view: its path there, and no key. */
    setting?: Setting;
    path?: string;
    key?: string;
    /** The conversion a choice of operators is of. */
    conversion?: ConversionPart;
    /** A library item it shows (a diagram's column): titled as the library names it now. */
    item?: { family: FamilyId; id: string };
  }
  interface ItemMeta {
    title: string;
    note?: string;
    /** The library item it is, and its scope in tare: right-clicking its title resets all of it. */
    item?: { family: FamilyId; id: string };
    key?: string;
  }
  interface GroupMeta {
    title: string;
    terms?: Texts;
    note?: string;
    sources?: Link[];
    /** What leaving any setting of it unset means, where that is the same for all. */
    unset?: WhenUnset;
    /** Where what it holds is kept in tare (keys or scopes): right-clicking its heading resets them. */
    keys?: readonly string[];
  }
  interface Renderers {
    /** A function as its written-out formula and sources. */
    method: "function";
    /** A compiled formula (or a library function): its lines written out. */
    compiled: "function";
    /** The library's functions together: each by name, or why it is left out. */
    functions: "function";
  }
}

/** Nothing to sort, filter or chart by. */
const PLAIN = { integer: false, chart: null, filter: null, compare: () => null } as const;

export const KINDS: AppKindFacts = {
  setting: PLAIN,
  // By how many colours: a stage's, or a step's.
  stage: { ...PLAIN, compare: (v) => ("coords" in v ? v.coords : v.traces).length },
  encoding: PLAIN,
  hop: PLAIN,
  deltas: { ...PLAIN, filter: "numberRange", compare: (d) => (d.each.length ? Math.max(...d.each) : null) },
  declaration: PLAIN,
  diagram: PLAIN,
};

/** The sheet's codes, as text: the app's settings name their own options (library/schema.ts). */
export const LANGUAGE: Language = { texts: (value: unknown) => ({ en: String(value) }), viewer: () => "en" };
