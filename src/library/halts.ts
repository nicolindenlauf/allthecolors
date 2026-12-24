/**
 * What stops the calculations reading an item, before any colour: the stages' halts
 * (science/pipeline.ts), at the item's settings. Each is said under the setting it is about, and marks
 * every option of a setting it involves that would bring it (advice.ts), so a choice that would stop a
 * view is marked in its list before it is made, by what the stages themselves check.
 */
import type { GeneratorRule, Halt, Input } from "../science/pipeline.ts";
import { namesIn, type Item, type Library } from "./families.ts";
import type { View } from "./families/views.ts";
import type { FamilyId } from "./schema.ts";
import type { ItemCite } from "./values.ts";

/** A halt at an item's settings: the path of the one it is `about`, and of every one it `involves`. */
export type ItemHalt = { text: string; cite?: readonly ItemCite[]; about: string; involves: readonly string[] };
/** The families an item's halts read, and its halts: its values nested, among those families' items
 * there; `id`, its id, where it is an item of the library. */
export type Halts = { reads: readonly FamilyId[]; of: (item: Item, library: Partial<Library>, id: string | null) => ItemHalt[] };

/** The stages' halts at an item's settings: each input of the stages at the settings that give it
 * (the one a halt about it is said under first). */
export const haltsAt = <R extends GeneratorRule & { cite: readonly ItemCite[] }>(
  halts: readonly Halt<R>[],
  at: Partial<Record<Input, readonly string[]>>,
): ItemHalt[] =>
  halts.map(({ text, about, involves, rules }) => ({
    text,
    ...(rules === undefined ? {} : { cite: rules.flatMap((rule) => rule.cite) }),
    about: at[about]?.[0] ?? "",
    involves: [...new Set(involves.flatMap((input) => at[input] ?? []))],
  }));

/** The halts of every view `through` takes (those through a pipeline, every one on your display), at
 * the settings of the item asking (`of`: its halts there), each said with the view's name; those it
 * says already (`said`), and those of none of its settings, left out. */
export const throughViews = (
  library: Partial<Library>,
  through: (view: View) => boolean,
  of: (view: View) => ItemHalt[],
  said: readonly ItemHalt[],
): ItemHalt[] => {
  const { shown } = namesIn((family, id) => library[family]?.[id]);
  const known = new Set(said.map(({ text }) => text));
  return Object.entries(library.views ?? {})
    .filter(([, view]) => through(view))
    .flatMap(([id, view]) =>
      of(view)
        .filter(({ text, involves }) => !known.has(text) && involves.length > 0)
        .map((halt) => ({ ...halt, text: `${shown("views", id) ?? id}: ${halt.text}` })),
    );
};
