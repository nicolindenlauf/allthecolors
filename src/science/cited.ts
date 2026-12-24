/**
 * Everything the app is made after a source, by section, as the page's Science section lists it
 * (ui/science.tsx): each in the one shape that says so (described.ts), and every source with what
 * cites it. Nothing here names one: the registries hold the blocks, the manifests the encodings'
 * fields, concepts and conversions, and a method is found where it is declared (its module's
 * `METHODS`, anywhere in science/ or formulas/).
 */
import { COLOUR_MODELS, DIGITAL_ENCODINGS, IMAGE_STATES, PRIMARIES, TRANSFER_FUNCTIONS, WHITES } from "../blocks/registry.ts";
import { DIAGRAMS } from "../diagrams/registry.ts";
import { FORMULA_FUNCTIONS } from "../formulas/native.ts";
import type { Described } from "./described.ts";
import { CONCEPTS } from "./encodings/concepts.ts";
import { HOPS, operatorsFor, STEPS } from "./encodings/conversions.ts";
import { FIELDS } from "./encodings/fields.ts";
import { TERMINOLOGY } from "./encodings/terminology.ts";
import type { Cite, Texts } from "./encodings/types.ts";
import type { SourceKey } from "./sources.ts";

/** Every module of science/ and formulas/ (but tests and what only they use, and this one, which
 * reads them). */
const MODULES = import.meta.glob<{ METHODS?: readonly Described[] }>(
  ["./**/*.ts", "../formulas/**/*.ts", "!./**/*.test.ts", "!./**/test-*.ts", "!../formulas/**/*.test.ts", "!./cited.ts"],
  { eager: true },
);
/** The app's own methods made after a source, by name: every module's METHODS. */
export const METHODS: readonly Described[] = Object.values(MODULES)
  .flatMap((module) => module.METHODS ?? [])
  .sort((a, b) => a.name.standard.localeCompare(b.name.standard));

export type Section = { id: string; title: Texts; items: readonly Described[] };

const section = (id: string, title: string, items: readonly Described[]): Section => ({ id, title: { standard: title }, items });

export const SECTIONS: readonly Section[] = [
  section("concept", "Concepts", CONCEPTS),
  section("field", "Fields of a colour image encoding", FIELDS),
  section("colour-model", "Colour models", COLOUR_MODELS.all),
  section("primaries", "Primaries", PRIMARIES.all),
  section("white", "Whites", WHITES.all),
  section("transfer-function", "Transfer functions", TRANSFER_FUNCTIONS.all),
  section("digital-encoding", "Digital encoding methods", DIGITAL_ENCODINGS.all),
  section("image-state", "Image states", IMAGE_STATES.all),
  section("conversion", "Conversions", HOPS),
  section("step", "Steps of a conversion", STEPS),
  // The operators, by the step each performs first.
  ...STEPS.map((step) => ({ id: step.id, title: step.name, items: operatorsFor(step.id) })),
  section("diagram", "Diagrams", DIAGRAMS.all),
  section("formula-function", "Functions formulas call", FORMULA_FUNCTIONS.all),
  section("method", "Methods", METHODS),
  section(
    "terminology",
    "Terminologies",
    Object.entries(TERMINOLOGY).map(([id, { name, definition, cite }]) => ({ id, name: { standard: name }, definition, cite })),
  ),
];

/** Everything listed: what an item holds of these is cited where it is listed, not with the item. */
const LISTED: ReadonlySet<object> = new Set(SECTIONS.flatMap(({ items }) => items));

const isCite = (value: unknown): value is Cite => value !== null && typeof value === "object" && typeof (value as Cite).source === "string";

/** Every source an item cites: its own, and those of what it says (its rules, locks, parameters, the
 * options it has of its own); not those of another item listed (e.g. a field's options that are
 * blocks). */
export const citesOf = (item: Described): Cite[] => {
  const found: Cite[] = [];
  const seen = new Set<object>();
  const walk = (value: unknown) => {
    if (value === null || typeof value !== "object" || seen.has(value) || (value !== item && LISTED.has(value))) return;
    seen.add(value);
    for (const [key, each] of Array.isArray(value) ? value.entries() : Object.entries(value)) {
      if (key === "cite" && Array.isArray(each)) found.push(...each.filter(isCite));
      else walk(each);
    }
  };
  walk(item);
  return found;
};

/** Where an item is listed. */
export type Listed = { section: Section; item: Described };

/** Each source cited, with the items citing it, in the sections' order. */
export const CITED: ReadonlyMap<SourceKey, readonly Listed[]> = (() => {
  const by = new Map<SourceKey, Listed[]>();
  for (const section of SECTIONS)
    for (const item of section.items)
      for (const source of new Set(citesOf(item).map(({ source }) => source))) by.set(source, [...(by.get(source) ?? []), { section, item }]);
  return by;
})();

/** A citation as the page tells it apart: its source, where in it, and how far it was checked. */
export const citeKey = ({ source, at, verify, secondHand }: { source?: string; at?: string } & Omit<Cite, "source" | "at">) =>
  JSON.stringify([source, at ?? null, verify ?? null, secondHand === true]);

/** What still has to be checked in the citations of what an item says (its rules, locks, parameters,
 * its own options): each once, and none it cites itself. */
export const toCheckIn = (item: Described): Cite[] => {
  const own = new Set(item.cite.map(citeKey));
  const found = citesOf(item).filter((cite) => (cite.verify !== undefined || cite.secondHand) && !own.has(citeKey(cite)));
  return [...new Map(found.map((cite) => [citeKey(cite), cite])).values()];
};

/** Every citation drawn in full where it is listed (ui/science.tsx): each item's own, and what is still
 * to be checked in what its rules cite. */
export const DRAWN: ReadonlySet<string> = new Set(SECTIONS.flatMap(({ items }) => items.flatMap((item) => [...item.cite, ...toCheckIn(item)])).map(citeKey));
