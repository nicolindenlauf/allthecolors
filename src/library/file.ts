/**
 * A library file: {family: {id: item}}, an item being its settings, nested as they are shown
 * (schema.ts), each value as values.ts writes it. The library the app comes with is one
 * (defaults.json), read as any other is: what it can say, an import can.
 *
 * An item of an id the library comes with is that item with the file's settings laid over it, so a
 * file says only what differs (an export does, see store.ts): a setting it gives null is left unset,
 * and the item itself null is taken out. Any other item is all of it: a setting it leaves out is as
 * it starts, or unset.
 *
 * Beside the library, a file may hold your display's settings (sheet/display-settings.ts), under
 * DISPLAY_SECTION: as they come with the file's over them, as an item the library comes with is read.
 *
 * A file is read strictly: a family or a setting there is none of, a value that is none of its
 * setting's, one that has to be given left out, an item chosen that is nowhere: each is a problem,
 * with where it is.
 */
import { DISPLAY_SETTINGS } from "../sheet/display-settings.ts";
import defaults from "./defaults.json";
import { definitionOf, settingsOf } from "./families.ts";
import type { Item, ItemReader, LibraryReader } from "./family.ts";
import { idRule, isId } from "./paths.ts";
import { FAMILIES, isGroup, leavesOf, nested, type FamilyId, type Node } from "./schema.ts";
import { inEffect, keptStart, readTree, readValue, writeTree, type Problem } from "./values.ts";

/** An item as a file has it. */
export type FileItem = Record<string, unknown>;
/** Where a file holds your display's settings, beside the library's families. */
export const DISPLAY_SECTION = "yourDisplay";
export type LibraryFile = { [F in FamilyId]?: Record<string, FileItem> } & { [DISPLAY_SECTION]?: FileItem };

/** The library as it comes, in its order. */
export const DEFAULTS = defaults as unknown as Record<FamilyId, Record<string, FileItem>>;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** An item of a file by path, of the settings every one of its family has (what its structure is
 * worked out from). */
const alwaysIn = (family: FamilyId, raw: unknown): ItemReader => {
  const settings = settingsOf(family, null);
  const { values } = readTree(settings, raw);
  const starts = new Map(leavesOf(settings).map(({ path, setting }) => [path, keptStart(setting)]));
  return (path) => inEffect(values.get(path) ?? starts.get(path) ?? null);
};

/** Settings as kept (`values`: as a file gives them, read): what it leaves out as it starts. */
const keptFrom = (nodes: readonly Node[], values: Map<string, unknown>) =>
  leavesOf(nodes).map(({ path, setting }) => [path, values.get(path) ?? keptStart(setting)] as const);

/** An item of a file: its structure, all of its settings as kept (what it leaves out as it starts;
 * where a setting may be left unset, values.ts Ignorable) and as they are taken (`item`: unset ones,
 * ignored ones too, null), and what is wrong with it. */
export const readItem = (family: FamilyId, raw: unknown, library: LibraryReader): { structure: unknown; item: Item; kept: Item; problems: Problem[] } => {
  const structure = definitionOf(family).structure(alwaysIn(family, raw), library);
  const settings = settingsOf(family, structure);
  const { values, problems } = readTree(settings, raw);
  const kept = keptFrom(settings, values);
  return { structure, item: nested(kept.map(([path, value]) => [path, inEffect(value)])), kept: nested(kept), problems };
};

/** An item as a file has it, from what it keeps (values.ts Ignorable). */
export const writeItem = (family: FamilyId, { structure, kept }: { structure: unknown; kept: Item }): FileItem =>
  writeTree(settingsOf(family, structure), kept);

/** Whether the library comes with an item of this id. */
export const comesWith = (family: FamilyId, id: string) => Object.hasOwn(DEFAULTS[family], id);

/** A nested item's settings (`nodes`) given by `raw`, and where it gives none, by `base` (where it
 * has one of the setting's values: as the store takes an item's default, see store.ts); what `raw`
 * gives that is no setting stays, to be told (see readTree). */
const laidOver = (nodes: readonly Node[], base: unknown, raw: Record<string, unknown>): Record<string, unknown> => {
  const out: Record<string, unknown> = { ...raw };
  const under = isRecord(base) ? base : {};
  for (const node of nodes) {
    const given = raw[node.id];
    if (isGroup(node)) {
      if (given !== undefined && !isRecord(given)) continue;
      const group = laidOver(node.settings, under[node.id], isRecord(given) ? given : {});
      if (Object.keys(group).length > 0) out[node.id] = group;
    } else if (!Object.hasOwn(raw, node.id) && Object.hasOwn(under, node.id) && readValue(node.type, under[node.id]).problem === undefined)
      out[node.id] = under[node.id];
  }
  return out;
};

/** A file's item over the one the library comes with (`base`): of the settings the two together
 * have (their structure), the file's, and where it gives none, the base's. */
const over = (family: FamilyId, base: FileItem, raw: unknown, library: LibraryReader): unknown => {
  if (!isRecord(raw)) return raw;
  const always = laidOver(settingsOf(family, null), base, raw);
  const structure = definitionOf(family).structure(alwaysIn(family, always), library);
  return laidOver(settingsOf(family, structure), base, raw);
};

/** Settings' problems (`nodes`, their values as read) at `under`; and what they choose that is in
 * neither the file nor the library (`all`). */
const problemsAt = (under: string, inThem: readonly Problem[], nodes: readonly Node[], values: Map<string, unknown>, all: LibraryReader): Problem[] => [
  ...inThem.map(({ at, problem }) => ({ at: at === "" ? under : `${under}/${at}`, problem })),
  // An item left unset, its choice kept ignored, chooses nothing: as releasing has it.
  ...leavesOf(nodes).flatMap(({ path, setting }) => {
    const chosen = inEffect(values.get(path));
    return setting.type.is === "item" && typeof chosen === "string" && all(setting.type.family, chosen) === null
      ? [{ at: `${under}/${path}`, problem: `no ${definitionOf(setting.type.family).singular} ${JSON.stringify(chosen)} in the file or the library` }]
      : [];
  }),
];

export type ReadItem = { family: FamilyId; id: string; raw: FileItem; item: Item; kept: Item };
/** The items of a file, in its order, those it takes out (null: of the library's own only), your
 * display's settings where it has them (as kept: as they come with the file's over them), and
 * everything wrong with it. `library`: what is there already, which its items may choose from too. */
export const readLibrary = (
  file: unknown,
  library: LibraryReader,
): { items: ReadItem[]; removed: { family: FamilyId; id: string }[]; display: Item | null; problems: Problem[] } => {
  const problems: Problem[] = [];
  const items: ReadItem[] = [];
  const removed: { family: FamilyId; id: string }[] = [];
  if (!isRecord(file)) return { items, removed, display: null, problems: [{ at: "", problem: `a library file is {"${FAMILIES[0]}": {"its-id": {…}}, …}` }] };
  for (const key of Object.keys(file))
    if (key !== DISPLAY_SECTION && !FAMILIES.includes(key as FamilyId))
      problems.push({ at: key, problem: `no such family (${FAMILIES.join(", ")}), nor your display (${DISPLAY_SECTION})` });
  const ownOf = (family: FamilyId) => (isRecord(file[family]) ? (file[family] as Record<string, unknown>) : {});
  // Each item as it is meant: one the library comes with, that one with the file's over it (once:
  // what it chooses may say what its settings are, a view's generator).
  const meant = new Map<string, unknown>();
  const meantOf = (family: FamilyId, id: string): unknown => {
    const key = `${family}/${id}`;
    if (!meant.has(key)) {
      const raw = ownOf(family)[id];
      meant.set(key, raw);
      if (raw !== null && comesWith(family, id)) meant.set(key, over(family, DEFAULTS[family][id], raw, all));
    }
    return meant.get(key);
  };
  const all: LibraryReader = (family, id) => {
    if (typeof id !== "string" || !Object.hasOwn(ownOf(family), id)) return library(family, id);
    return ownOf(family)[id] === null ? null : alwaysIn(family, meantOf(family, id));
  };
  for (const family of FAMILIES) {
    const own = file[family];
    if (own === undefined) continue;
    if (!isRecord(own)) {
      problems.push({ at: family, problem: `its items by id: {"its-id": {…}}` });
      continue;
    }
    for (const [id, given] of Object.entries(own)) {
      const under = `${family}/${id}`;
      if (!isId(family, id)) {
        problems.push({ at: under, problem: idRule(family) });
        continue;
      }
      if (given === null) {
        if (comesWith(family, id)) removed.push({ family, id });
        else problems.push({ at: under, problem: "only an item the library comes with is taken out (null)" });
        continue;
      }
      const raw = meantOf(family, id);
      const { structure, item, kept, problems: inItem } = readItem(family, raw, all);
      const settings = settingsOf(family, structure);
      problems.push(...problemsAt(under, inItem, settings, readTree(settings, raw).values, all));
      items.push({ family, id, raw: raw as FileItem, item, kept });
    }
  }
  return { items, removed, display: file[DISPLAY_SECTION] === undefined ? null : readDisplay(file[DISPLAY_SECTION], all, problems), problems };
};

/** Your display's settings as a file gives them: as they come with its values over them, as kept;
 * what is wrong with them told to `problems`. */
const readDisplay = (raw: unknown, all: LibraryReader, problems: Problem[]): Item => {
  const { values, problems: inThem } = readTree(DISPLAY_SETTINGS, raw);
  problems.push(...problemsAt(DISPLAY_SECTION, inThem, DISPLAY_SETTINGS, values, all));
  return nested(keptFrom(DISPLAY_SETTINGS, values));
};
