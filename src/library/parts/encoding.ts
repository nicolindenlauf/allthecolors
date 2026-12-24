/**
 * A colour image encoding as settings: a setting per field in its four groups (ISO 22028-1:2016,
 * 3.9), made from the fields' manifests (science/encodings): an encoding of the library is these.
 */
import { intern } from "../../science/colour.ts";
import { chooseEach, FIELD_IDS, fieldOf, fieldsOfGroup, GROUP_IDS, type Encoding, type FieldId, type Group } from "../../science/encodings/index.ts";
import { GROUPS, type Option } from "../../science/encodings/types.ts";
import { at, type Choice, type Node, type Part, type Setting, type WhenUnset } from "../schema.ts";

const GROUP_NAMES: Record<Group, string> = {
  "colour space encoding": "Colour space encoding",
  "image state": "Image state",
  "reference viewing environment": "Reference viewing environment",
  "reference medium": "Reference medium",
};
const GROUP_NOTES: Record<Group, string> = {
  "colour space encoding": "The colour space colours are given in, and how its values are stored.",
  "image state": "Whether it encodes a scene or a picture, and the white it counts as white.",
  "reference viewing environment": "The surroundings the picture is meant to be seen in.",
  "reference medium": "The display or print the picture is meant for: its white, its black, its gamut.",
};

export const choiceOfBlock = ({ id, name, definition, cite }: Option): Choice => ({ id, name, definition, cite });

/** A field as a setting: of the encoding its item is, left unspecified where the field may be; or as
 * `part` says, left unset as `unset` says. */
const fieldSetting = (id: FieldId, as?: { unset: WhenUnset; part: Part }): Setting => {
  const field = fieldOf(id);
  const unset = as?.unset ?? (field.unset === undefined ? undefined : { label: "unspecified", means: field.unset.means, cite: field.unset.cite });
  return {
    id,
    name: field.name,
    note: field.definition,
    cite: field.cite,
    type:
      field.value === "choice"
        ? { is: "choice", options: (field.options ?? []).map(choiceOfBlock), ...(field.measured === undefined ? {} : { measured: field.measured }) }
        : { is: "number", min: 0, unit: field.unit, ...(field.usual === undefined ? {} : { usual: field.usual }) },
    ...(unset === undefined ? {} : { unset }),
    part: as?.part ?? { is: "field", field: id },
  };
};

/** A field of an encoding of the library an item names (at `encoding`) given in its place, kept under
 * `under` by its id (Part "override"); left unset, the encoding's own. */
export const overrideSetting = (field: FieldId, encoding: string, under: string): Setting =>
  fieldSetting(field, {
    unset: { label: "the encoding's", means: "The encoding's own is taken." },
    part: { is: "override", field, encoding, under },
  });

/** Fields given in an encoding's place, by id: one unset (null) or missing is the encoding's own. */
export type Given = Readonly<Partial<Record<FieldId, unknown>>>;
/** What an item gives in an encoding's place: its values under `under`, by field id (Part "override"). */
export const givenIn = (item: unknown, under: string): Given => {
  const there = at(item, under);
  return typeof there === "object" && there !== null ? there : {};
};

const overriding = new WeakMap<Encoding, Map<string, Encoding>>();
/** An encoding with the fields given in its place, each chosen in it as the page enters a choice
 * (validate.ts chooseEach: the locks it brings move with it); the encoding itself where none is given. */
export const overridden = (encoding: Encoding, given: Given): Encoding => {
  const values = Object.fromEntries(FIELD_IDS.flatMap((field) => (given[field] === undefined || given[field] === null ? [] : [[field, given[field]]])));
  if (Object.keys(values).length === 0) return encoding;
  let mine = overriding.get(encoding);
  if (mine === undefined) overriding.set(encoding, (mine = new Map()));
  const key = JSON.stringify(values);
  let made = mine.get(key);
  if (made === undefined) mine.set(key, (made = intern(chooseEach(encoding, values))));
  return made;
};

/** An encoding's settings, in their groups. */
export const ENCODING_SETTINGS: readonly Node[] = GROUPS.map((group) => ({
  id: GROUP_IDS[group],
  name: { standard: GROUP_NAMES[group] },
  note: GROUP_NOTES[group],
  settings: fieldsOfGroup(group).map((id) => fieldSetting(id)),
}));
