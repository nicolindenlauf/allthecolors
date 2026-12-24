import { settingPaths, type ColumnDef, type ColumnGroupDef, type EntryDef, type EntryGroupDef, type Read, type SettingPath } from "@nico.lindenlauf/corollary";
import { tare } from "@nico.lindenlauf/tare";
import { beforeAll, beforeEach, describe, expect, it, onTestFinished } from "vitest";
import { DEFAULTS } from "../library/file.ts";
import { keyOf, LIBRARY_SCOPE } from "../library/paths.ts";
import { FAMILIES, nested } from "../library/schema.ts";
import { duplicateItem, libraryNow, syncLibrary, writeKey } from "../library/store.ts";
import { engine } from "../ui/engine.ts";
import { DISPLAY_SCOPE, displayKey, yourEncoding } from "./display-settings.ts";
import { entryOf } from "./refs.ts";
import { displayItem, exportFile, importFile, keptSheet, layoutScope, writeSettings } from "./settings.ts";
import { madeSheet } from "./sheet.ts";
import { structureOf } from "./structure.ts";
import { DISPLAY_WIDGET } from "./widgets.ts";

beforeAll(() => tare.start({ storage: null }));
beforeEach(() => {
  for (const scope of [LIBRARY_SCOPE, DISPLAY_SCOPE]) tare.reset(scope);
  syncLibrary();
});

const sheetNow = () => madeSheet(structureOf(libraryNow()));
const entriesOf = (entries: (EntryDef | EntryGroupDef)[]): EntryDef[] => entries.flatMap((each) => ("entries" in each ? entriesOf(each.entries) : [each]));

describe("the sheet", () => {
  it("checks out with the app's templates, as the library comes and with a copy of every item", () => {
    expect(() => engine.check(sheetNow())).not.toThrow();
    const library = libraryNow();
    for (const family of FAMILIES) for (const id of Object.keys(library[family])) duplicateItem(family, id);
    syncLibrary();
    expect(() => engine.check(sheetNow())).not.toThrow();
  });

  it("checks out where a generator's formula can't be read: its views give it no seeds or parameters", () => {
    writeKey(keyOf("generators", "glasbey", "formula"), "{");
    syncLibrary();
    expect(() => engine.check(sheetNow())).not.toThrow();
  });

  it("gives a setting left unset, with nothing standing in for it, as none to what reads it, which isn't made none by it", () => {
    const sheet = sheetNow();
    const columnsOf = (columns: (ColumnDef | ColumnGroupDef)[]): ColumnDef[] =>
      columns.flatMap((each) => ("columns" in each ? columnsOf(each.columns) : [each]));
    const unset = new Set(
      sheet.widgets.flatMap(({ id, entries }) =>
        entriesOf(entries)
          .filter((entry) => entry.meta.setting?.unset !== undefined && !("inherited" in entry.reads))
          .map((entry) => `${id}/${entry.id}`),
      ),
    );
    const slots: [string, Record<string, Read>][] = [
      ...sheet.widgets.flatMap(({ id, entries }) => entriesOf(entries).map((entry): [string, Record<string, Read>] => [`${id}/${entry.id}`, entry.reads])),
      ...sheet.tables.flatMap(({ id, columns }) =>
        columnsOf(columns).flatMap((column): [string, Record<string, Read>][] => [
          [`${id}.${column.id}`, column.reads],
          ...(column.nested === undefined ? [] : [[`${id}.${column.id} nested`, column.nested.reads] as [string, Record<string, Read>]]),
        ]),
      ),
    ];
    const madeNone = slots.flatMap(([slot, reads]) =>
      Object.entries(reads).flatMap(([name, read]) => {
        if (read.maybe || (read.from !== "widget" && read.from !== "family")) return [];
        const widgets = read.from === "widget" ? [read.widget] : read.widgets;
        return widgets.flatMap((widget) =>
          [...unset]
            .filter((key) => key.startsWith(`${widget}/`) && (read.entries ?? [key.slice(widget.length + 1)]).includes(key.slice(widget.length + 1)))
            .map((key) => `${slot} reads ${key} as ${name}`),
        );
      }),
    );
    expect(madeNone).toEqual([]);
  });

  it("gives what draws on your display your display as it is: its encoding with what you give of it in its place", () => {
    const sheet = sheetNow();
    const entryIn = (widget: string, id: string) => entriesOf(sheet.widgets.find((each) => each.id === widget)!.entries).find((entry) => entry.id === id)!;
    const encoding = entryIn(DISPLAY_WIDGET, "encoding");
    const named = libraryNow().encodings.srgb.encoding;
    const given = new Map<string, unknown>([[entryOf("overrides/mediumWhiteLuminance"), 400]]);
    // What it reads: the encoding chosen, what your display's settings give, the Science widget's method.
    const inputs = Object.fromEntries(
      Object.entries(encoding.reads).map(([name, read]) => {
        if (read.from !== "widget") return [name, named];
        const [entry] = read.entries ?? [];
        return [name, read.widget === DISPLAY_WIDGET ? (given.get(entry) ?? null) : entryIn(read.widget, entry).formula({})];
      }),
    );
    expect(encoding.formula(inputs)).toEqual(yourEncoding(named, nested([["overrides/mediumWhiteLuminance", 400]])));
  });

  it("has every parameter of a view's formula under one heading, which resets them where each is kept", () => {
    const parametersOf = (widget: string) => {
      const group = sheetNow()
        .widgets.find(({ id }) => id === widget)!
        .entries.find(({ id }) => id === "group:params")!;
      return { entries: "entries" in group && group.entries.map(({ id }) => id), keys: "keys" in group.meta && group.meta.keys };
    };
    expect(parametersOf("view-0")).toEqual({ entries: ["params:k", "params:N"], keys: [keyOf("views", "0", "params")] });
  });
});

describe("the sheet's settings", () => {
  const K: SettingPath = ["widgets", "view-0", "entries", "params:k", "input"];
  const YOURS: SettingPath = ["widgets", "display", "entries", "display", "input"];
  const open = () => {
    const sheet = sheetNow();
    const defaults = engine.defaultsOf(sheet);
    const kept = keptSheet(defaults, sheet);
    // Followed, as on the page: what is read is kept until a change is heard.
    onTestFinished(kept.settings.subscribe(() => {}));
    return { kept, at: (path: SettingPath) => settingPaths(kept.settings.get()).find(([each]) => each.join("/") === path.join("/"))?.[1] };
  };

  it("read their inputs from the library and your display, and write them there", () => {
    const { kept, at } = open();
    expect(at(K)).not.toBe(20);
    writeKey(keyOf("views", "0", "params/k"), 20);
    expect(at(K)).toBe(20);
    expect(at(YOURS)).toBe(displayItem().display);

    kept.onRequest([
      { path: K, value: 24 },
      { path: YOURS, value: "display-p3" },
    ]);
    expect(libraryNow().views["0"].own.params).toEqual({ k: 24 });
    expect(displayItem().display).toBe("display-p3");
    expect([at(K), at(YOURS)]).toEqual([24, "display-p3"]);
  });

  it("keep the layout under its widget's scope, which resets it", () => {
    const { kept, at } = open();
    const path: SettingPath = ["widgets", "view-0", "entries", "params:k", "averagePast"];
    const before = at(path);
    kept.onRequest([{ path, value: 2 }]);
    expect(at(path)).toBe(2);
    tare.reset(layoutScope("view-0"));
    expect(at(path)).toEqual(before);
  });
});

describe("a file of your display", () => {
  it("sets it up as it comes with the file's over it, choosing from the file too, and is what the export writes", () => {
    const file = {
      yourDisplay: {
        display: "my-display",
        overrides: { adoptedWhiteLuminance: 150, colourGamut: { red: [0.68, 0.32], green: [0.265, 0.69], blue: [0.15, 0.06] } },
      },
      encodings: { "my-display": { ...DEFAULTS.encodings["bt2100-pq"], name: "My display" } },
    };
    writeSettings([[displayKey("conversion"), "relative-css4"]]);
    importFile(file, "add");
    expect(displayItem()).toMatchObject({
      display: "my-display",
      overrides: { adoptedWhiteLuminance: 150, colourGamut: "0.68 0.32 0.265 0.69 0.15 0.06" },
      conversion: "relative-clip",
    });
    expect(exportFile()).toEqual(file);
    // A file without it leaves it as it is; one choosing what is nowhere is taken in nowhere.
    importFile({ encodings: { srgb: { name: "First" } } }, "add");
    expect(displayItem()).toMatchObject({ display: "my-display", overrides: { adoptedWhiteLuminance: 150 } });
    expect(() => importFile({ yourDisplay: { display: "gone" }, encodings: { srgb: { name: "Second" } } }, "add")).toThrow(
      /yourDisplay\/display: no encoding "gone" in the file or the library/,
    );
    expect(libraryNow().encodings.srgb.name).toBe("First");
  });
});
