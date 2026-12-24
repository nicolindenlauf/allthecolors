/**
 * Every field of a colour image encoding, in FIELD_IDS's order, and reading one of an encoding: an
 * option by id, whether a field applies, and the value the calculations take for it.
 */
import { COLOUR_SPACE_ENCODING } from "./colour-space-encoding.ts";
import { IMAGE_STATE } from "./image-state.ts";
import { primariesXy, whiteXy } from "./measured.ts";
import { REFERENCE_MEDIUM } from "./reference-medium.ts";
import { holds, workedOut, type Reading } from "./rules.ts";
import { FIELD_IDS, type Encoding, type Field, type FieldId, type Group, type Lock, type Option, type Rule, type Value } from "./types.ts";
import { VIEWING_ENVIRONMENT } from "./viewing-environment.ts";

const ALL = [...COLOUR_SPACE_ENCODING, ...IMAGE_STATE, ...VIEWING_ENVIRONMENT, ...REFERENCE_MEDIUM];
const BY_ID = new Map(ALL.map((field) => [field.id, field]));

export const FIELDS: Field[] = FIELD_IDS.map((id) => {
  const field = BY_ID.get(id);
  if (field === undefined) throw new Error(`No manifest for the field ${id}`);
  return field;
});

export const fieldOf = (id: FieldId): Field => BY_ID.get(id)!;

/** The fields ISO 22028-1 puts in a group, in FIELD_IDS's order. */
export const fieldsOfGroup = (group: Group): FieldId[] => FIELD_IDS.filter((id) => fieldOf(id).group === group);

/** The groups as an encoding is kept and written: an object each, its fields in it. */
export const GROUP_IDS: Record<Group, string> = {
  "colour space encoding": "space",
  "image state": "state",
  "reference viewing environment": "viewing",
  "reference medium": "medium",
};
/** Where a field is in an encoding written so: "space/primaries". */
export const fieldPath = (id: FieldId) => `${GROUP_IDS[fieldOf(id).group]}/${id}`;
/** An encoding of one written in its groups; a field left out is unspecified. */
export const ungrouped = (groups: unknown): Encoding => {
  const of = (groups ?? {}) as Record<string, Record<string, Value> | undefined>;
  return Object.fromEntries(FIELD_IDS.map((id) => [id, of[GROUP_IDS[fieldOf(id).group]]?.[id] ?? null])) as Encoding;
};
/** An encoding written in its groups, its unspecified fields left out. */
export const grouped = (e: Encoding): Record<string, Record<string, Value>> => {
  const out: Record<string, Record<string, Value>> = {};
  for (const id of FIELD_IDS) if (isGiven(e[id])) (out[GROUP_IDS[fieldOf(id).group]] ??= {})[id] = e[id];
  return out;
};

const OPTIONS = new Map(FIELDS.map((field) => [field.id, new Map((field.options ?? []).map((option) => [option.id, option]))]));

/** A choice field's option by id, if it has one. */
export const optionOf = (field: FieldId, id: string): Option | undefined => OPTIONS.get(field)?.get(id);

export const isFieldId = (id: string): id is FieldId => BY_ID.has(id as FieldId);

/** Whether a field's value is given, not left unspecified. */
export const isGiven = (value: Value | undefined) => value !== null && value !== undefined;

/** An encoding as given, as rules read it: a field can be told where it is given. */
const asGiven = (e: Encoding): Reading => ({ value: (field) => e[field], known: (field) => isGiven(e[field]) });

/** The rule that keeps a field from applying to an encoding, if one does: a rule of its `applies`
 * that fails on the fields as given. */
export const inapplicableBy = (e: Encoding, id: FieldId): Rule | undefined => fieldOf(id).applies?.find((rule) => holds(rule, asGiven(e)) === false);

/** Fields as rules and locks read them where an encoding is checked: each as the calculations take
 * it (`value`), known where it applies and has a value. */
const checking = (e: Encoding, value: (field: FieldId) => Value): Reading => ({
  value,
  known: (field) => isGiven(value(field)) && inapplicableBy(e, field) === undefined,
});

/** A lock in effect: of an option given where its field applies, on a field that applies, its
 * conditions holding, worked out. */
export type Holding = { lock: Lock; by: { field: FieldId; option: string }; value: Value };

/** The locks in effect in an encoding, in the manifests' order, read as `reading` takes the fields
 * (`readingOf`: as it is checked); `on` a field, those fixing it. */
export const locksIn = (e: Encoding, reading: Reading, on?: FieldId): Holding[] => {
  const holding: Holding[] = [];
  for (const field of FIELDS) {
    const given = e[field.id];
    if (field.value !== "choice" || !isGiven(given) || inapplicableBy(e, field.id) !== undefined) continue;
    const option = optionOf(field.id, String(given));
    if (option === undefined) continue;
    for (const lock of option.locks ?? []) {
      if ((on !== undefined && lock.field !== on) || inapplicableBy(e, lock.field) !== undefined) continue;
      if ((lock.when ?? []).some((rule) => holds(rule, reading) !== true)) continue;
      const value = workedOut(lock, reading);
      if (value !== undefined) holding.push({ lock, by: { field: field.id, option: option.id }, value });
    }
  }
  return holding;
};

/** Fields being worked out: those done, those still open (outermost first), and the outermost open
 * one read again while it was (a lock and a stand-in reading each other). */
type Working = { done: Map<FieldId, Value>; open: FieldId[]; reread: number };
const working = (): Working => ({ done: new Map(), open: [], reread: Infinity });

const resolve = (e: Encoding, id: FieldId, at: Working): Value => {
  if (at.done.has(id)) return at.done.get(id)!;
  const open = at.open.indexOf(id);
  // Read again while it is worked out: not known there, so a lock reading it stands in for nothing.
  if (open >= 0) {
    at.reread = Math.min(at.reread, open);
    return null;
  }
  const depth = at.open.push(id) - 1;
  let value: Value;
  if (isGiven(e[id]) && inapplicableBy(e, id) === undefined) value = e[id];
  else {
    const { unset } = fieldOf(id);
    const of = (field: FieldId) => resolve(e, field, at);
    // What the encoding's own choices fix it to stands in first: a lock in effect on it.
    value =
      unset === undefined ? null : (locksIn(e, checking(e, of), id)[0]?.value ?? workedOut(unset, { value: of, known: (field) => isGiven(of(field)) }) ?? null);
  }
  // An option standing for another field's value is that value.
  const of = typeof value === "string" ? optionOf(id, value)?.standsFor : undefined;
  if (of !== undefined) value = resolve(e, of, at);
  at.open.pop();
  // Worked out reading one still open further out: provisional, worked out again where asked.
  if (at.reread >= depth) {
    at.done.set(id, value);
    at.reread = Infinity;
  }
  return value;
};

/** The value the calculations take for a field: the one given where it applies; else what stands in
 * for it: what a lock in effect fixes it to, or Field.unset, worked out from the others as the
 * calculations take them (a field read again while it is worked out: not known); an option standing
 * for another field's value, that value; null where nothing stands in. */
export const resolved = (e: Encoding, id: FieldId): Value => resolve(e, id, working());

/** Every field as the calculations take it (resolved). */
export const takenOf = (e: Encoding): Encoding => {
  const at = working();
  return Object.fromEntries(FIELD_IDS.map((id) => [id, resolve(e, id, at)])) as Encoding;
};

/** A field as two encodings are compared by it: a chromaticity by its numbers, a building block's or
 * given. */
const comparedAs = (id: FieldId, value: Value) => {
  const { measured } = fieldOf(id);
  return measured === undefined ? value : ((measured === "white" ? whiteXy(value) : primariesXy(value)) ?? value);
};
/** Whether two encodings are alike in some fields as the calculations take them, so one left unspecified
 * is the same as one given what stands in for it. */
export const alikeIn = (a: Encoding, b: Encoding, ids: readonly FieldId[] = FIELD_IDS): boolean => {
  const [x, y] = [takenOf(a), takenOf(b)];
  return ids.every((id) => x[id] === y[id] || JSON.stringify(comparedAs(id, x[id])) === JSON.stringify(comparedAs(id, y[id])));
};

/** Whether `e` keeps a field as `base` has it: as the calculations take it (`resolved`: a gamut of "its
 * colour primaries" kept as the gamut those primaries bound), or not applying in `e`, which then has
 * nothing of it to differ in (a digital encoding method in OKLCh, whose numbers are no codes). */
export const keepsField = (e: Encoding, base: Encoding, id: FieldId): boolean => inapplicableBy(e, id) !== undefined || resolved(e, id) === resolved(base, id);

/** An encoding as rules read it where it is checked: each field as the calculations take it (given,
 * or what stands in for it), so what they take obeys the rules; a field can be told where it applies
 * and has a value. */
export const readingOf = (e: Encoding, taken: Encoding = takenOf(e)): Reading => checking(e, (field) => taken[field]);
