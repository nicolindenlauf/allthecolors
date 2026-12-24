/** Encodings: colour image encodings (ISO 22028-1), what a view outputs to and what your display is. */
import { formula, maybe, widget } from "@nico.lindenlauf/corollary";
import { encodingName } from "../../science/colour.ts";
import { FIELD_IDS, fieldPath, optionOf, ungrouped, type Encoding } from "../../science/encodings/index.ts";
import { doc, entryOf, type EntryDef } from "../../sheet/refs.ts";
import { CITE, NAME, NOTE, parts, type Family } from "../family.ts";
import { ENCODING_SETTINGS } from "../parts/encoding.ts";

export type EncodingItem = { name: string; note: string; encoding: Encoding };

/** The entry holding an encoding together, from its fields' entries: as chosen, nothing overridden.
 * What breaks the manifests' rules is flagged at it and at each field, and stops the stages reading
 * it until resolved (science/colour.ts mustBeValid). A field unspecified is a value too: read with
 * `maybe`. */
const encodingEntry = (widgetId: string): EntryDef => {
  const own = widget<Record<string, unknown>>(widgetId);
  return {
    id: "encoding",
    kind: "encoding",
    meta: doc("encoding"),
    ...formula(Object.fromEntries(FIELD_IDS.map((field) => [field, maybe(own.get(entryOf(fieldPath(field))))])), (values) => values as unknown as Encoding),
  };
};

const named = (field: Parameters<typeof optionOf>[0], value: unknown) => optionOf(field, String(value))?.name.standard ?? String(value);

export const encodings: Family<null, EncodingItem> = {
  id: "encodings",
  title: "Encodings",
  singular: "encoding",
  structure: () => null,
  settings: () => [NAME, ...ENCODING_SETTINGS, NOTE, CITE],
  value: (item) => ({ name: String(item.name), note: String(item.note), encoding: ungrouped(item) }),
  // Its colour model and space, image state, white and medium where it has one.
  autoName: ({ encoding: e }) =>
    parts(
      encodingName(e),
      named("imageState", e.imageState),
      typeof e.adoptedWhiteLuminance === "number" && `white ${e.adoptedWhiteLuminance}`,
      e.imageState !== "scene-referred" && typeof e.mediumWhiteLuminance === "number" && `${e.mediumBlackLuminance ?? 0}–${e.mediumWhiteLuminance} cd/m²`,
    ),
  entries: ({ widget: id }, settings) => [encodingEntry(id), ...settings],
};
