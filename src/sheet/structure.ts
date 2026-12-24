/**
 * What the sheet is built from (corollary's SheetLoader params): the library's items, each one's name
 * and what its settings depend on (Family.structure: a formula's seeds and parameters, a diagram's
 * type). Values are not in it: they reach the sheet as its inputs, so changing one recalculates what
 * reads it without building the sheet anew.
 */
import { perFamily } from "../library/families.ts";
import type { FamilyId } from "../library/schema.ts";
import type { Held } from "../library/store.ts";

export type StructureItem = { id: string; name: string; structure: unknown };
export type Structure = Record<FamilyId, StructureItem[]>;

export const structureOf = (library: Held): Structure =>
  perFamily((family) =>
    Object.keys(library[family]).map((id) => ({ id, name: (library[family][id] as { name: string }).name, structure: library.items[family][id].structure })),
  );
