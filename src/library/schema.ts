/**
 * What a library item is made of: its settings, nested as they are shown, kept and written to a file.
 *
 * A setting says what it is called, what it is, what value it takes (its type), and either what it
 * starts as or, where it may be left unset, what happens then. A group holds settings (and groups)
 * under a heading. Their ids, joined by "/", are the setting's path: the same in a library file
 * (file.ts), in what the browser keeps (store.ts), in the sheet (sheet/entries.ts) and in the page's
 * reset and dots, so one definition makes all of them.
 *
 * Every definition is plain data: the page and the calculation workers make the same from the same.
 */
import type { Cite, FieldId, HopId, Measured, StepId, Texts } from "../science/encodings/types.ts";

export const FAMILIES = ["pipelines", "generators", "functions", "encodings", "conversions", "diagrams", "views"] as const;
export type FamilyId = (typeof FAMILIES)[number];

/** One of a choice's options: a building block, or an option of the setting's own. */
export type Choice = { id: string; name: Texts; definition?: string; cite?: readonly Cite[] };

/** What a setting's value is (values.ts checks, reads and writes each). `usual`: what a number usually
 * is, for a slider where it has no least and greatest; one past it is taken too. */
export type ValueType =
  /** Text on one line, or over several. */
  | { is: "text" }
  | { is: "lines" }
  /** A generator's formula, or a function's definition. */
  | { is: "formula" }
  | { is: "definition" }
  /** What it needs of a colour image encoding: rules of the manifests' kind (science/encodings),
   * merged onto theirs where it is checked. */
  | { is: "rules" }
  | { is: "number"; min?: number; max?: number; step?: number; unit?: string; whole?: true; usual?: readonly [number, number] }
  /** One of its options; `measured`, or chromaticities as numbers (science/encodings/measured.ts). */
  | { is: "choice"; options: readonly Choice[]; measured?: Measured }
  /** An item of the library. */
  | { is: "item"; family: FamilyId }
  /** A seed: a colour's numbers, in the seeds' encoding. */
  | { is: "seed" }
  /** A curve: points [x, y] from x = 0 to 1. */
  | { is: "curve" }
  /** Where it comes from: sources the app cites, or the item's own. */
  | { is: "sources" };

/** What leaving a setting unset is called in its control's button ("unspecified", "the generator's"),
 * and what happens then, in a sentence (it may name an encoding's fields and options as {field} and
 * {field:option}). Leaving it so keeps its own value in place, ignored (values.ts Ignorable), until it
 * is taken back. */
export type WhenUnset = { label: string; means: string; cite?: readonly Cite[] };

/** What a setting is a part of, where its control needs the rest: a field of the colour image encoding
 * its item is (an encoding of the library), or of one it names (at the path `encoding`) given in its
 * place (your display's, as it is: every field so given kept under `under`, by its id), or a step of
 * the conversion its item is (a conversion of the library), or a number its operators take. What each
 * says of it: advice.ts. */
export type Part =
  | { is: "field"; field: FieldId }
  | { is: "override"; field: FieldId; encoding: string; under: string }
  | { is: "step"; step: StepId }
  | { is: "operatorParam"; param: string };
/** A conversion as an item shows it: where it runs (null: a conversion of the library, wherever it is
 * chosen), and the paths of the encodings of the library it goes between, where the item chooses them
 * (a pipeline's working encoding, your display's); where the item gives fields of the one converted
 * to in place of its own (your display's, as it is), what they are kept under (Part "override"). */
export type ConversionPart = { hop: HopId | null; from?: string; to?: string; toOverrides?: string };

export type Setting = {
  id: string;
  name: Texts;
  /** What it is, in a sentence or two. */
  note?: string;
  /** Written out (TeX). */
  tex?: string;
  cite?: readonly Cite[];
  type: ValueType;
  /** What it is where nothing is given; a setting with neither this nor `unset` has to be given. */
  default?: unknown;
  /** It may be left unset (null): what that means. */
  unset?: WhenUnset;
  part?: Part;
};
export type Group = { id: string; name: Texts; note?: string; cite?: readonly Cite[]; settings: readonly Node[] };
export type Node = Setting | Group;

export const isGroup = (node: Node): node is Group => "settings" in node;

/** What leaving a setting unset means, where every setting right in a group says the same: said once,
 * at the group. */
export const sharedUnset = ({ settings }: Pick<Group, "settings">): WhenUnset | undefined => {
  const [first, ...others] = settings.map((node) => (isGroup(node) ? undefined : node.unset));
  return first !== undefined && others.length > 0 && others.every((unset) => unset?.label === first.label && unset.means === first.means) ? first : undefined;
};

/** A setting where it is: its path under its item. */
export type Leaf = { path: string; setting: Setting };
const leaves = new WeakMap<readonly Node[], readonly Leaf[]>();
/** Every setting of a tree, in its order. */
export const leavesOf = (nodes: readonly Node[]): readonly Leaf[] => {
  let found = leaves.get(nodes);
  if (found === undefined) {
    found = nodes.flatMap((node) =>
      isGroup(node) ? leavesOf(node.settings).map(({ path, setting }) => ({ path: `${node.id}/${path}`, setting })) : [{ path: node.id, setting: node }],
    );
    leaves.set(nodes, found);
  }
  return found;
};

/** What a setting is before anything is given: its default, or unset. */
export const startOf = (setting: Setting): unknown => setting.default ?? null;

/** What is at a path of a nested item; undefined where nothing is. */
export const at = (item: unknown, path: string): unknown =>
  path
    .split("/")
    .reduce<unknown>(
      (of, part) =>
        typeof of === "object" && of !== null && !Array.isArray(of) && Object.hasOwn(of, part) ? (of as Record<string, unknown>)[part] : undefined,
      item,
    );
/** An item with another value at a path: a copy along the path, the rest shared. */
export const setAt = (item: unknown, path: string, value: unknown): Record<string, unknown> => {
  const [first, ...rest] = path.split("/");
  const of = typeof item === "object" && item !== null && !Array.isArray(item) ? (item as Record<string, unknown>) : {};
  return { ...of, [first]: rest.length === 0 ? value : setAt(of[first], rest.join("/"), value) };
};
/** A nested item of values by path. */
export const nested = (values: Iterable<readonly [path: string, value: unknown]>): Record<string, unknown> => {
  const item: Record<string, unknown> = {};
  for (const [path, value] of values) {
    const parts = path.split("/");
    let of = item;
    for (const part of parts.slice(0, -1)) of = (of[part] ??= {}) as Record<string, unknown>;
    of[parts[parts.length - 1]] = value;
  }
  return item;
};
