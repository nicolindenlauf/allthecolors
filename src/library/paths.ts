/**
 * Where each part of the library is kept: a key per setting, its path under its item's scope
 * ("library/encodings/srgb/medium/mediumWhiteLuminance"), so a value, a group of them, an item, a family
 * or the whole library resets as one. Paths only: the sheet (and so the workers) names them too.
 */
import { FAMILIES, type FamilyId } from "./schema.ts";

export const LIBRARY_SCOPE = "library";
export const familyScope = (family: FamilyId) => `${LIBRARY_SCOPE}/${family}`;
export const itemScope = (family: FamilyId, id: string) => `${familyScope(family)}/${id}`;
/** A setting's key: its item's scope and its path there (schema.ts). */
export const keyOf = (family: FamilyId, id: string, path: string) => `${itemScope(family, id)}/${path}`;

/** A family's order (every item it knows, shown or not), and the items added to its defaults. */
export const orderKey = (family: FamilyId) => `${familyScope(family)}/order`;
export const addedKey = (family: FamilyId) => `${familyScope(family)}/added`;
/** Whether an item is in the library: true for a default one, false for one added (so resetting an
 * added item takes it out again, and resetting a removed default one brings it back). */
export const PRESENT = "present";

/** The families whose items are in slots, numbered from 0: an item's id is its slot's number, its
 * place among them (views: a file names the slot each lands in; a slot can be empty). */
export const inSlots = (family: FamilyId) => family === "views";
/** Whether an item of a family can have an id: in slots, a slot's number (0, 1, …, one the page
 * counts exactly: a slot beside it is one more or less); else letters, digits and "-", a letter first,
 * not a family's own keys. */
export const isId = (family: FamilyId, id: string) =>
  inSlots(family) ? /^(0|[1-9][0-9]*)$/.test(id) && Number.isSafeInteger(Number(id)) : /^[A-Za-z][A-Za-z0-9-]*$/.test(id) && id !== "order" && id !== "added";
/** What an id that isn't one of a family's should be. */
export const idRule = (family: FamilyId) =>
  inSlots(family)
    ? `an id is the number of its slot: 0, 1, 2, … up to ${Number.MAX_SAFE_INTEGER}`
    : `an id is letters, digits and "-", a letter first, and not "order" or "added"`;

/** What a key of the library is: a setting of an item; null for anything else. */
export const parseKey = (key: string): { family: FamilyId; id: string; path: string } | null => {
  const [scope, family, id, ...path] = key.split("/");
  return scope === LIBRARY_SCOPE && FAMILIES.includes(family as FamilyId) && path.length > 0 ? { family: family as FamilyId, id, path: path.join("/") } : null;
};
