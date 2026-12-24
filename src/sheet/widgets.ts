/**
 * The widgets: one per item of the library, made from its family's definition (its settings as
 * entries, its calculated ones around them); Functions (the library's functions together, as every
 * formula calls them); and Your display (the encoding you look at, and the conversion into it).
 */
import { CalculationError, formula, maybe, widget, type WidgetDef } from "@nico.lindenlauf/corollary";
import { definitionOf, settingsOf } from "../library/families.ts";
import { chosenConversion } from "../library/families/conversions.ts";
import { itemScope, keyOf } from "../library/paths.ts";
import { leavesOf, type FamilyId } from "../library/schema.ts";
import { capital, type Encoding, type HopChoice } from "../science/encodings/index.ts";
import { DISPLAY_CONVERSION, DISPLAY_SETTINGS, displayKey } from "./display-settings.ts";
import { doc, entryOf, FUNCTIONS_WIDGET, itemChosen, science, settingEntries, widgetIdOf } from "./refs.ts";
import type { Structure, StructureItem } from "./structure.ts";

/** An item's widget: `library`, what the whole library is made of (the items its entries may choose). */
export const itemWidget = (family: FamilyId, { id, name, structure }: StructureItem, library: Structure): WidgetDef => {
  const definition = definitionOf(family);
  const of = { widget: widgetIdOf(family, id), structure, ids: (other: FamilyId) => library[other].map((item) => item.id) };
  const settings = settingEntries(
    settingsOf(family, structure),
    (path) => keyOf(family, id, path),
    (path) => definition.standIn?.(of, path) ?? null,
  );
  return {
    id: of.widget,
    links: true,
    meta: { title: name || capital(definition.singular), item: { family, id }, key: itemScope(family, id) },
    entries: definition.entries(of, settings),
  };
};

/** Every function's text, in the library's order, bound together: one that doesn't compile fails only
 * where it is called, so the others' formulas go on. */
export const functionsWidget = ({ functions }: Structure): WidgetDef => ({
  id: FUNCTIONS_WIDGET,
  links: true,
  meta: { title: "Functions", note: "The library's functions, as every formula calls them." },
  entries: [
    {
      id: "all",
      kind: "function",
      renderer: "functions",
      meta: doc("functions"),
      // Each function's text read as f0, f1, … in the library's order.
      ...formula(
        {
          ...Object.fromEntries(functions.map((f, i) => [`f${i}`, widget<{ definition: string }>(widgetIdOf("functions", f.id)).get("definition")])),
          bind: science.get("bindFunctions"),
        },
        ({ bind, ...texts }) =>
          bind(
            Object.entries(texts)
              .sort(([a], [b]) => Number(a.slice(1)) - Number(b.slice(1)))
              .map(([, text]) => String(text)),
          ),
      ),
    },
  ],
});

/** Your display: its settings (display-settings.ts), the encoding chosen, and the operators of the
 * conversion chosen of a view's output into it: the Views table's last column. */
export const DISPLAY_WIDGET = "display";
export const yourDisplay = widget<{ display: string; encoding: Encoding; conversion: string; choice: HopChoice }>(DISPLAY_WIDGET);
/** What your display's settings give of it in place of its encoding's own, as their entries hold it:
 * each by the field it gives. */
const OVERRIDING = leavesOf(DISPLAY_SETTINGS).flatMap(({ path, setting: { part } }) => (part?.is === "override" ? [{ path, field: part.field }] : []));
const yourDisplaySettings = widget<Record<string, unknown>>(DISPLAY_WIDGET);
export const displayWidget = ({ encodings, conversions }: Structure): WidgetDef => ({
  id: DISPLAY_WIDGET,
  links: true,
  meta: { title: "Your display", note: "The encoding you look at, and how a view's output is converted into it." },
  entries: settingEntries(DISPLAY_SETTINGS, displayKey).flatMap((entry) =>
    entry.id === "display"
      ? [
          entry,
          {
            id: "encoding",
            kind: "encoding",
            meta: doc("yourDisplayEncoding"),
            ...formula(
              {
                chosen: maybe(
                  itemChosen<{ encoding: Encoding }>(
                    "encodings",
                    encodings.map(({ id }) => id),
                    "Your display",
                    yourDisplay.get("display"),
                  ).get("encoding"),
                ),
                overridden: science.get("overridden"),
                ...Object.fromEntries(OVERRIDING.map(({ path, field }) => [field, maybe(yourDisplaySettings.get(entryOf(path)))])),
              },
              ({ chosen, overridden, ...given }) => {
                if (chosen === null) throw new CalculationError("No encoding in the library to be your display");
                return overridden(chosen, given);
              },
            ),
          },
        ]
      : entry.id === "conversion"
        ? [
            entry,
            chosenConversion(
              "choice",
              DISPLAY_CONVERSION,
              conversions.map(({ id }) => id),
              yourDisplay.get("conversion"),
            ),
          ]
        : [entry],
  ),
});
