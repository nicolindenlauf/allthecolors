/**
 * What a family of the library is: everything about one, in one file (families/). Its settings
 * (schema.ts) make what is kept, shown, named, reset, written to a file and read from one; its
 * widget's calculated entries are what it gives the rest of the sheet.
 */
import type { Entries, StandIn } from "../sheet/refs.ts";
import type { Halts } from "./halts.ts";
import type { FamilyId, Node, Setting } from "./schema.ts";

/** An item, nested as its settings are: every one there, unset ones null. */
export type Item = Record<string, unknown>;
/** An item read by path, wherever it is (the library as it is, a file being read). */
export type ItemReader = (path: string) => unknown;
export type LibraryReader = (family: FamilyId, id: unknown) => ItemReader | null;

/** An item's name as shown; undefined for one that isn't there. */
export type NameOf = (family: FamilyId, id: string) => string | undefined;

export type Family<Structure, Value> = {
  id: FamilyId;
  /** "Pipelines", "pipeline". */
  title: string;
  singular: string;
  /** Listed by name wherever its items are (else in the library's order). */
  byName?: true;
  /** What its settings depend on besides being its settings (a formula's seeds and parameters, a
   * diagram's type): plain data. The sheet is built anew only where one of these changes. */
  structure: (item: ItemReader, library: LibraryReader) => Structure;
  /** The settings of an item of a structure; those that are always there, for none. */
  settings: (structure: Structure | null) => readonly Node[];
  /** An item as the calculations and the page take it. */
  value: (item: Item) => Value;
  /** What an item with no name of its own is called: its values put together, so it never says other
   * than what the item does. */
  autoName: (value: Value, nameOf: NameOf) => string;
  /** The calculated entries of an item's widget, around its settings' (`settings`). `ids`: the items
   * of a family, those an entry may choose from. */
  entries: (of: { widget: string; structure: Structure; ids: (family: FamilyId) => readonly string[] }, settings: Entries) => Entries;
  /** What stops the calculations reading an item as it is (halts.ts). */
  halts?: Halts;
  /** What stands in for a setting left unset, where the sheet calculates it. */
  standIn?: (of: { widget: string; structure: Structure }, path: string) => StandIn | null;
  /** What a new item starts with, where not as the family's first does; and a copy, where something of
   * it can't be the same. `taken`: the family's items now. */
  fresh?: (taken: readonly Value[]) => Item;
  copied?: (item: Item, taken: readonly Value[]) => Item;
};

// ─────────────────────────────────────────────────────────────── settings every family has

export const NAME: Setting = {
  id: "name",
  name: { standard: "Name" },
  note: "What it is called.",
  type: { is: "text" },
  default: "",
};
export const NOTE: Setting = {
  id: "note",
  name: { standard: "Note" },
  note: "What it is and what it is for, in your words.",
  type: { is: "lines" },
  default: "",
};
export const CITE: Setting = {
  id: "cite",
  name: { standard: "Sources" },
  note: "Where it comes from: what its figures or its method are taken from.",
  type: { is: "sources" },
  default: [],
};

/** Parts of a name, those that say something. */
export const parts = (...all: (string | null | false | undefined)[]) => all.filter((p): p is string => typeof p === "string" && p !== "").join(" · ");
