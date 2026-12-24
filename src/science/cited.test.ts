import { describe, expect, it } from "vitest";
import type { Block } from "../blocks/define.ts";
import { DIAGRAMS } from "../diagrams/registry.ts";
import { FORMULA_FUNCTIONS } from "../formulas/native.ts";
import { COLOUR_MODELS, DIGITAL_ENCODINGS, IMAGE_STATES, OPERATORS, PRIMARIES, TRANSFER_FUNCTIONS, WHITES } from "../blocks/registry.ts";
import { settingsOf } from "../library/families.ts";
import { FAMILIES } from "../library/schema.ts";
import { libraryNow } from "../library/store.ts";
import { DISPLAY_SETTINGS } from "../sheet/display-settings.ts";
import { DOCS } from "../sheet/docs.ts";
import { CITED, citesOf, METHODS, SECTIONS } from "./cited.ts";
import { FIELDS } from "./encodings/fields.ts";
import type { Cite } from "./encodings/types.ts";
import { SOURCES, type SourceKey } from "./sources.ts";

const REGISTRIES: { all: readonly Block[] }[] = [
  COLOUR_MODELS,
  PRIMARIES,
  WHITES,
  TRANSFER_FUNCTIONS,
  DIGITAL_ENCODINGS,
  IMAGE_STATES,
  OPERATORS,
  DIAGRAMS,
  FORMULA_FUNCTIONS,
];

/** Every source cited in `value`, however deep. */
const sourcesIn = (value: unknown, found = new Set<SourceKey>(), seen = new Set<object>()): Set<SourceKey> => {
  if (value === null || typeof value !== "object" || seen.has(value)) return found;
  seen.add(value);
  for (const [key, each] of Array.isArray(value) ? value.entries() : Object.entries(value)) {
    if (key === "cite" && Array.isArray(each)) for (const cite of each as Cite[]) found.add(cite.source);
    else sourcesIn(each, found, seen);
  }
  return found;
};

describe("what the page lists with its sources", () => {
  it("lists every block of every registry, and everything, once", () => {
    const listed = SECTIONS.flatMap(({ items }) => items);
    for (const block of REGISTRIES.flatMap(({ all }) => all))
      expect(
        listed.filter((item) => item === block),
        block.id,
      ).toHaveLength(1);
    expect(new Set(listed).size).toBe(listed.length);
  });

  it("each names itself and says what it is, and so does every option of a field", () => {
    const all = [...SECTIONS.flatMap(({ items }) => items), ...FIELDS.flatMap(({ options }) => options ?? [])];
    const unsaid = all.filter(({ name, definition }) => name.standard.trim() === "" || !/^\S.*[.)]$/s.test(definition));
    expect(unsaid.map(({ id, definition }) => [id, definition])).toEqual([]);
  });

  it("finds the methods where they are declared", () => {
    expect(METHODS.map(({ id }) => id).sort()).toEqual([
      "delta-e-ab",
      "delta-e-itp",
      "formula-language",
      "monotone-cubic",
      "neutral-grey",
      "powerless-hue",
      "rgb-to-xyz",
      "to-the-browser",
    ]);
    expect(SECTIONS.find(({ id }) => id === "method")?.items).toBe(METHODS);
  });

  it("indexes every source an item cites, with the item", () => {
    for (const section of SECTIONS)
      for (const item of section.items)
        for (const { source } of citesOf(item))
          expect(
            CITED.get(source)?.some((listed) => listed.item === item),
            `${item.id} cites ${source}`,
          ).toBe(true);
    for (const source of CITED.keys()) expect(SOURCES[source], source).toBeDefined();
  });

  it("finds the sources of what an item says, not of another item listed that it holds", () => {
    // A field's options of its own (a "none") are its; its options that are blocks are listed as blocks.
    const field = FIELDS.find(({ id }) => id === "primaries")!;
    const blocks: readonly object[] = PRIMARIES.all;
    const own = field.options!.filter((option) => !blocks.includes(option));
    expect(own.length).toBeGreaterThan(0);
    const found = new Set(citesOf(field).map(({ source }) => source));
    for (const option of own) for (const { source } of option.cite) expect(found.has(source), source).toBe(true);
    const bt709Only = PRIMARIES.of("bt709")
      .cite.map(({ source }) => source)
      .filter((source) => !sourcesIn({ ...field, options: own }).has(source));
    for (const source of bt709Only) expect(found.has(source), source).toBe(false);
  });

  it("lists every source the app cites anywhere: the sheet's docs, your display's settings, every family's", () => {
    const library = libraryNow();
    const cited = sourcesIn([
      DOCS,
      DISPLAY_SETTINGS,
      FAMILIES.map((family) => [settingsOf(family, null), Object.values(library.items[family]).map(({ structure }) => settingsOf(family, structure))]),
    ]);
    for (const source of cited) expect(CITED.has(source), `${source} is cited but not listed`).toBe(true);
  });
});
