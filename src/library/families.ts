/** The library's families, each defined in a file of its own (families/). */
import type { Family, Item } from "./family.ts";
import { conversions } from "./families/conversions.ts";
import { diagrams } from "./families/diagrams.ts";
import { encodings } from "./families/encodings.ts";
import { functions } from "./families/functions.ts";
import { generators } from "./families/generators.ts";
import { pipelines } from "./families/pipelines.ts";
import { views } from "./families/views.ts";
import { FAMILIES, type FamilyId, type Node } from "./schema.ts";

export const DEFINITIONS = { pipelines, generators, functions, encodings, conversions, diagrams, views };
type Definitions = typeof DEFINITIONS;

/** The library as the calculations and the page take it: each family's items by id, in their order. */
export type Library = { [F in FamilyId]: Record<string, ReturnType<Definitions[F]["value"]>> };

/** A family's definition, whichever it is. */
export const definitionOf = (family: FamilyId) => DEFINITIONS[family] as unknown as Family<unknown, { name: string }>;

/** Per family, a value of each (a fresh one per family). */
export const perFamily = <T>(make: (family: FamilyId) => T): Record<FamilyId, T> =>
  Object.fromEntries(FAMILIES.map((family) => [family, make(family)])) as Record<FamilyId, T>;

const made = new Map<string, readonly Node[]>();
/** The settings of an item of a structure: the same object for the same structure. */
export const settingsOf = (family: FamilyId, structure: unknown): readonly Node[] => {
  const key = `${family}|${JSON.stringify(structure)}`;
  let nodes = made.get(key);
  if (nodes === undefined) {
    if (made.size > 1000) made.clear();
    made.set(key, (nodes = definitionOf(family).settings(structure)));
  }
  return nodes;
};

/** What the items of a library (each one's value, where it is there) are called: by their values
 * alone (`auto`), and as shown, by their own name or else by that. */
export const namesIn = (valueOf: (family: FamilyId, id: string) => { name: string } | undefined) => {
  const auto = (family: FamilyId, id: string): string | undefined => {
    const value = valueOf(family, id);
    return value && definitionOf(family).autoName(value, shown);
  };
  const shown = (family: FamilyId, id: string): string | undefined => valueOf(family, id)?.name.trim() || auto(family, id);
  return { auto, shown };
};
/** In the order of their names, as a reader looks for one: by letter, numbers by their value ("base 2"
 * before "base 10"), case and accents aside. */
export const byName = <T extends { name: string }>(items: readonly T[]): T[] =>
  [...items].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }));

export type { Item };
