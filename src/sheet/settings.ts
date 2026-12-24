/**
 * What the app keeps in tare besides the library (library/store.ts), and the sheet's settings built
 * from both.
 *
 * - `view/…`: what the page shows (your display and the conversion into it, whether its card and
 *   export and import's are open, how far arrows reach, the terminology).
 * - `sheet/…`: corollary's layout settings, each a key at its path (an entry's position, a column's
 *   width, …), undone and reset as one scope.
 *
 * The sheet's inputs are the settings (library/schema.ts): an entry reading one names its key in its
 * meta, read from there and written back there. Nothing else ties the two.
 */
import { settingPaths, settingsByPath, slotsOf, type SettingPath, type SheetDef, type SheetSettings } from "@nico.lindenlauf/corollary";
import { setting, tare, type Setting as Kept } from "@nico.lindenlauf/tare";
import { DISPLAY_SECTION, type LibraryFile } from "../library/file.ts";
import { LIBRARY_SCOPE, parseKey } from "../library/paths.ts";
import type { Item } from "../library/family.ts";
import { at, leavesOf, nested } from "../library/schema.ts";
import { choosesItem, exportLibrary, importLibrary, releaseChoices, resetPath, valueNow, writeKey } from "../library/store.ts";
import { inEffect, keptOf, keptProblem, keptStart, same, writeKept } from "../library/values.ts";
import type { Terminology } from "../science/encodings/index.ts";
import { DISPLAY_SCOPE, DISPLAY_SETTINGS, displayKey } from "./display-settings.ts";

// ─────────────────────────────────────────────────────────────── your display

/** Your display's settings as tare keeps them, by key: as the library keeps its own, one that may be
 * left unset keeping its own value, ignored or not (values.ts Ignorable). */
const OUTSIDE = new Map(
  leavesOf(DISPLAY_SETTINGS).map((leaf) => {
    const key = displayKey(leaf.path);
    const kept = setting<unknown>(key, { default: keptStart(leaf.setting) });
    if (leaf.setting.type.is === "item") choosesItem(leaf.setting.type.family, kept as Kept<string>);
    return [key, { ...leaf, kept }] as const;
  }),
);
type Outside = typeof OUTSIDE extends Map<string, infer O> ? O : never;

/** A setting as kept, where that is one of its type's; else as it starts. */
const outsideKept = ({ setting, kept }: Outside) => {
  const value = tare.read(kept);
  return keptProblem(setting, value) === null ? value : keptStart(setting);
};
/** A setting's value, as what reads it takes it (an ignored one unset). */
const outsideValue = (of: Outside) => inEffect(outsideKept(of));

/** Your display's settings now, nested (`displayItem`: as what reads them takes them; `displayKept`: as
 * kept): the same object while none of them changes. */
const nestedNow = (each: (of: Outside) => unknown) => {
  let last: { read: unknown; item: Item } | null = null;
  return (): Item => {
    const read = tare.read(DISPLAY_SCOPE);
    if (last !== null && last.read === read) return last.item;
    const now = nested([...OUTSIDE.values()].map((of) => [of.path, each(of)]));
    const item = last !== null && same(last.item, now) ? last.item : now;
    last = { read, item };
    return item;
  };
};
export const displayItem = nestedNow(outsideValue);
export const displayKept = nestedNow(outsideKept);

/** Writes settings by their keys, the library's or your display's, as one change. */
export const writeSettings = (values: Iterable<readonly [key: string, value: unknown]>) =>
  tare.batch(() => {
    for (const [key, value] of values) {
      const outside = OUTSIDE.get(key);
      if (outside === undefined) writeKey(key, value);
      else tare.write(outside.kept, keptOf(outside.setting, value));
    }
  });

/** A file of the library and your display (library/file.ts) taken in, as one change, or nothing of it
 * where anything is wrong with it: the library as `how` says (store.ts importLibrary); your display,
 * where the file has it, as it comes with the file's over it, either way (it is no part of the
 * library: a file without it leaves it as it is). */
export const importFile = (file: unknown, how: "replace" | "add") =>
  tare.batch(() => {
    const display = importLibrary(file, how);
    if (display === null) return;
    for (const { path, kept } of OUTSIDE.values()) tare.write(kept, at(display, path));
  });

/** What differs from the library and your display as they come, as a file (library/file.ts): the
 * library's (store.ts exportLibrary), and before it, where any differs, your display's settings that
 * do, as a file writes them. */
export const exportFile = (): LibraryFile => {
  const display = nested(
    [...OUTSIDE.values()].flatMap((of) => {
      const kept = outsideKept(of);
      return same(kept, keptStart(of.setting)) ? [] : [[of.path, writeKept(of.setting.type, kept)] as const];
    }),
  );
  return Object.keys(display).length === 0 ? exportLibrary() : { [DISPLAY_SECTION]: display, ...exportLibrary() };
};

/** Settings back to their defaults: at a key, or everything in a scope, of the library or your display.
 * As one change with what they choose released where it is no longer there (a default display
 * encoding taken out), as resetting the library's does (resetPath). */
export const resetSettings = (path: string) =>
  isOutside(path)
    ? tare.batch(() => {
        tare.reset(path);
        releaseChoices();
      })
    : resetPath(path);
const isOutside = (path: string) => path === DISPLAY_SCOPE || path.startsWith(`${DISPLAY_SCOPE}/`);

// ─────────────────────────────────────────────────────────────── the page

/** The words the page uses for the encodings' fields and the conversions' steps: the standard's
 * (ISO 22028-1, its gaps filled from CIE, ITU-R and ICC), or ACES's, OCIO's or Resolve's. */
export const TERMINOLOGY = setting<Terminology>("view/terminology", { default: "standard" });
/** How many links away from a value its arrows reach, each way. */
export const LINK_DEPTH = setting("view/linkDepth", { default: 1 });
/** Whether the cards on top, your display's and export and import's, are open: one for both, kept,
 * and no change to undo. */
export const TOP_OPEN = setting("view/topOpen", { default: true, undo: 0 });

/** Where corollary's layout settings are kept, and one widget's among them (its entries' order,
 * which are hidden, …): right-clicking its card's title resets them with its values. */
export const SHEET_SCOPE = "sheet";
export const layoutScope = (widget: string) => `${SHEET_SCOPE}/widgets/${widget}`;

// ─────────────────────────────────────────────────────────────── the sheet's settings

/** OpenOptions' `settings` and `onRequest`. */
export type KeptSheet = ReturnType<typeof settingsByPath>;

/** Whether a setting is the layout's: all of a sheet's settings but its inputs (the settings their
 * entries name), and its items' `links` (every item's arrows are drawn, on hover, as the sheet says:
 * nothing kept). */
const isLayout = (path: SettingPath) => path[path.length - 1] !== "input" && !(path.length === 3 && path[2] === "links");

/** A sheet's settings (corollary's settingsByPath): its layout kept under SHEET_SCOPE, a key at each
 * path; its inputs the settings their entries name. A key's change reads what is at it again, and
 * nothing else; a key the sheet has nothing at (an item added, the terminology), nothing. */
export const keptSheet = (defaults: SheetSettings, sheet: SheetDef): KeptSheet => {
  const layoutKey = (path: SettingPath) => `${SHEET_SCOPE}/${path.join("/")}`;
  const layout = new Map(
    settingPaths(defaults)
      .filter(([path]) => isLayout(path))
      .map(([path, fallback]) => [layoutKey(path), { path, kept: setting(layoutKey(path), { default: fallback }) }]),
  );
  /** The key each entry reading a setting keeps it at, by widget and entry. */
  const keyOf = new Map(
    sheet.widgets.flatMap((widget) =>
      slotsOf(widget).flatMap(({ id, meta }) => (meta.setting === undefined || meta.key === undefined ? [] : [[`${widget.id}/${id}`, meta.key] as const])),
    ),
  );
  const inputKey = (path: SettingPath) => (path[path.length - 1] === "input" ? keyOf.get(`${path[1]}/${path[3]}`) : undefined);
  const pathsAt = Map.groupBy(
    settingPaths(defaults).map(([path]) => path),
    (path) => inputKey(path) ?? layoutKey(path),
  );

  return settingsByPath(defaults, {
    read: (path) => {
      const key = inputKey(path);
      if (key !== undefined) {
        const outside = OUTSIDE.get(key);
        return outside === undefined ? (valueNow(key) ?? null) : outsideValue(outside);
      }
      const of = layout.get(layoutKey(path));
      return of === undefined ? undefined : tare.read(of.kept);
    },
    write: (request) =>
      tare.batch(() => {
        for (const { path, value } of request) {
          if (path[path.length - 1] === "input") {
            const key = inputKey(path);
            if (key !== undefined && !(parseKey(key) !== null && same(valueNow(key), value))) writeSettings([[key, value]]);
            continue;
          }
          const of = layout.get(layoutKey(path));
          if (of === undefined) throw new Error(`No setting ${layoutKey(path)}`);
          tare.write(of.kept, value);
        }
      }),
    subscribe: (listener) => {
      const stops = [SHEET_SCOPE, LIBRARY_SCOPE, DISPLAY_SCOPE].map((scope) =>
        tare.subscribe(scope, ({ key }) => {
          const changed = pathsAt.get(key);
          if (changed !== undefined) listener(changed);
        }),
      );
      return () => stops.forEach((stop) => stop());
    },
  });
};
