/**
 * The library as the browser keeps it (tare): a key per setting of every item (paths.ts), declared
 * with what it is by default, so only what differs is kept, and anything resets: a value, a group, an
 * item, a family, the library. An item's defaults are a file's (file.ts):
 *
 * - a default item's, those of defaults.json;
 * - an imported item's, those of the file it came from (kept with it);
 * - a copy's or a new item's, those of the item it was made from.
 *
 * Whether an item is there is a key too (`present`): resetting an added item takes it out, resetting
 * a removed default one brings it back. A family's `added` holds the items added, so their keys are
 * declared again on the next start, and its `order` the order shown.
 *
 * Nothing is read wider than it is needed: an item is made of its own scope, a name of the items it
 * names, and each is the same object until one of those changes (itemNow, nameNow, familyNow), so
 * what shows one thing follows that alone (scopesOfItem, scopesOfFamily; ui/library.tsx).
 *
 * Nothing here knows a family: what an item's settings are, what they take and what they mean is its
 * definition's (families/).
 */
import { setting, tare, type Setting as Kept } from "@nico.lindenlauf/tare";
import { definitionOf, namesIn, perFamily, settingsOf, type Library } from "./families.ts";
import type { Item, ItemReader, LibraryReader } from "./family.ts";
import { DEFAULTS, readLibrary, writeItem, type FileItem, type LibraryFile } from "./file.ts";
import { addedKey, familyScope, inSlots, isId, itemScope, keyOf, LIBRARY_SCOPE, orderKey, parseKey, PRESENT } from "./paths.ts";
import { at, FAMILIES, leavesOf, nested, type FamilyId, type Leaf, type Node, type Setting } from "./schema.ts";
import { inEffect, keptOf, keptProblem, keptStart, readKept, same, writeKept, type Problem } from "./values.ts";

type Flat = Record<string, unknown>;
/** An item added: imported (as its file has it), a copy of one imported (its file's, `copy`), or made
 * from a default one. */
type Added = Record<string, { item: FileItem; copy?: true } | { from: string }>;

const ORDER = perFamily((family) => setting<string[]>(orderKey(family), { default: Object.keys(DEFAULTS[family]) }));
const ADDED = perFamily((family) => setting<Added>(addedKey(family), { default: {} }));

const isDefault = (family: FamilyId, id: string) => Object.hasOwn(DEFAULTS[family], id);
const firstDefault = (family: FamilyId) => Object.keys(DEFAULTS[family])[0];

/** The items' keys declared so far, with their defaults. */
const keys = new Map<string, Kept<unknown>>();
const isDeclared = (family: FamilyId, id: string) => keys.has(keyOf(family, id, PRESENT));

// ─────────────────────────────────────────────────────────────── an item's values

/** What is kept: an item's values by key, the items its family has added, and their order. */
type Source = { item: (family: FamilyId, id: string) => Flat; added: (family: FamilyId) => Added; order: (family: FamilyId) => readonly string[] };
const NOTHING: Flat = {};
const NOW: Source = {
  item: (family, id) => (isDeclared(family, id) ? (tare.read(itemScope(family, id)) as Flat) : NOTHING),
  added: (family) => tare.read(ADDED[family]),
  order: (family) => tare.read(ORDER[family]),
};
/** Nothing: the library as it comes. */
const AS_IT_COMES: Source = { item: () => NOTHING, added: () => ({}), order: () => [] };

/** The item of a file an item's defaults are, and whether it is that item itself (a copy or a new one
 * has no name to come back to: its values name it). */
const originOf = (kept: Source, family: FamilyId, id: string): { raw: FileItem; itself: boolean } => {
  if (isDefault(family, id)) return { raw: DEFAULTS[family][id], itself: true };
  const record = kept.added(family)[id];
  if (record !== undefined && "item" in record) return { raw: record.item, itself: record.copy !== true };
  return { raw: DEFAULTS[family][record?.from ?? ""] ?? DEFAULTS[family][firstDefault(family)], itself: false };
};

const given = new WeakMap<FileItem, Map<Setting, unknown>>();
/** What a file's item has at a setting; where it has nothing the setting takes, what that starts as. */
const givenBy = (raw: FileItem, { path, setting }: Leaf): unknown => {
  let known = given.get(raw);
  if (known === undefined) given.set(raw, (known = new Map()));
  if (!known.has(setting)) {
    const value = at(raw, path);
    const read = value === undefined || value === null ? null : readKept(setting, value);
    known.set(setting, read === null || read.problem !== undefined ? keptStart(setting) : read.value);
  }
  return known.get(setting);
};
const defaultOf = (kept: Source, family: FamilyId, id: string, leaf: Leaf): unknown => {
  const { raw, itself } = originOf(kept, family, id);
  return leaf.path === "name" && !itself ? "" : givenBy(raw, leaf);
};
/** What an item keeps at a setting: what is kept, where the setting keeps that (values.ts keptProblem),
 * else its default. */
const valueOf = (kept: Source, family: FamilyId, id: string, leaf: Leaf): unknown => {
  const value = kept.item(family, id)[keyOf(family, id, leaf.path)];
  const fits = value !== undefined && keptProblem(leaf.setting, value) === null;
  return fits ? value : defaultOf(kept, family, id, leaf);
};

const isKnown = (kept: Source, family: FamilyId, id: string) => isDefault(family, id) || Object.hasOwn(kept.added(family), id);
const isPresent = (kept: Source, family: FamilyId, id: string) => (kept.item(family, id)[keyOf(family, id, PRESENT)] ?? isDefault(family, id)) === true;

/** An item read by path, of the settings every one of its family has. */
const always = perFamily((family) => new Map(leavesOf(settingsOf(family, null)).map((leaf) => [leaf.path, leaf])));
const readerOf =
  (kept: Source, family: FamilyId, id: string): ItemReader =>
  (path) => {
    const leaf = always[family].get(path);
    return leaf === undefined ? undefined : inEffect(valueOf(kept, family, id, leaf));
  };
const libraryIn =
  (kept: Source): LibraryReader =>
  (family, id) =>
    typeof id === "string" && isKnown(kept, family, id) && isPresent(kept, family, id) ? readerOf(kept, family, id) : null;
const structureOf = (kept: Source, family: FamilyId, id: string) => definitionOf(family).structure(readerOf(kept, family, id), libraryIn(kept));
const nodesNow = (family: FamilyId, id: string) => settingsOf(family, structureOf(NOW, family, id));

/** Every item a family knows: its default ones, then those added. */
const knownIds = (family: FamilyId): string[] => [...Object.keys(DEFAULTS[family]), ...Object.keys(NOW.added(family)).filter((id) => !isDefault(family, id))];
/** The same in its order (in slots, theirs): those its order leaves out after it. */
const orderedIds = (family: FamilyId): string[] => {
  if (inSlots(family)) return knownIds(family).sort((a, b) => Number(a) - Number(b));
  const known = new Set(knownIds(family));
  return [...new Set([...NOW.order(family).filter((id) => known.has(id)), ...known])];
};

// ─────────────────────────────────────────────────────────────── the keys

/** Declares a key, or declares it again where its default has changed (tare keeps what it keeps). */
const declare = (key: string, value: unknown) => {
  const known = keys.get(key);
  if (known === undefined || !same(known.default, value)) keys.set(key, setting(key, { default: value }));
};
/** Declares what every item of a family has, where an item has nothing declared yet: what is kept of
 * it can only be read then, and says what else it has (Family.structure). */
const declareFirst = (family: FamilyId, id: string) => {
  if (isDeclared(family, id)) return;
  declare(keyOf(family, id, PRESENT), isDefault(family, id));
  for (const leaf of always[family].values()) declare(keyOf(family, id, leaf.path), defaultOf(NOW, family, id, leaf));
};
/** What each item's keys were last declared of: its settings, and the item its defaults are. */
const declaredOf = new Map<string, { nodes: readonly Node[]; raw: FileItem }>();
/** Declares an item's keys as it is now, where they aren't. */
const declareItem = (family: FamilyId, id: string) => {
  declareFirst(family, id);
  const nodes = nodesNow(family, id);
  const { raw } = originOf(NOW, family, id);
  const scope = itemScope(family, id);
  const last = declaredOf.get(scope);
  if (last?.nodes === nodes && last.raw === raw) return;
  declaredOf.set(scope, { nodes, raw });
  for (const leaf of leavesOf(nodes)) declare(keyOf(family, id, leaf.path), defaultOf(NOW, family, id, leaf));
};

// The default items, as the page loads: tare.start then loads what is kept for them.
for (const family of FAMILIES) for (const id of Object.keys(DEFAULTS[family])) declareItem(family, id);

/** Declares what the library holds now: the added items' keys, the settings a new structure has (a
 * seed a formula has just declared, a view's of another generator). Of all of them first what they
 * have anyway: a view's inputs are its generator's, which may be an added one too. */
export const syncLibrary = () => {
  const known = FAMILIES.flatMap((family) => knownIds(family).map((id) => [family, id] as const));
  for (const [family, id] of known) declareFirst(family, id);
  for (const [family, id] of known) declareItem(family, id);
  releaseChoices();
};

let scheduled = false;
/** After tare.start: declares what it kept for added items, and follows the library as it changes.
 * Declaring tells tare's readers, so it waits for the change to be over. */
export const startLibrary = () => {
  syncLibrary();
  return tare.subscribe(LIBRARY_SCOPE, () => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      syncLibrary();
    });
  });
};

// ─────────────────────────────────────────────────────────────── the library as it is

/** An item as it is now. */
export type HeldItem<F extends FamilyId = FamilyId> = {
  /** What its settings depend on (Family.structure), and all of them, nested, unset ones null (an
   * ignored one too). */
  structure: unknown;
  item: Item;
  /** The same as kept: where a setting may be left unset, its value and whether it is ignored
   * (values.ts Ignorable). */
  kept: Item;
  /** As the calculations and the page take it. */
  value: Library[F][string];
  /** Whether it is in the library (a default one taken out isn't, and is still known). */
  there: boolean;
};

const held = new WeakMap<Flat, { nodes: readonly Node[]; raw: FileItem; made: HeldItem }>();
/** An item its family knows, as it is now: the same object while nothing it is made of changes. */
export const itemNow = <F extends FamilyId>(family: F, id: string): HeldItem<F> | undefined => {
  if (!isDeclared(family, id) || !isKnown(NOW, family, id)) return undefined;
  const there = isPresent(NOW, family, id);
  if (!there && !isDefault(family, id)) return undefined;
  const structure = structureOf(NOW, family, id);
  const nodes = settingsOf(family, structure);
  const { raw } = originOf(NOW, family, id);
  const flat = NOW.item(family, id);
  const known = held.get(flat);
  if (known?.nodes === nodes && known.raw === raw) return known.made as HeldItem<F>;
  const values = leavesOf(nodes).map((leaf) => [leaf.path, valueOf(NOW, family, id, leaf)] as const);
  const item = nested(values.map(([path, value]) => [path, inEffect(value)]));
  const made = { structure, item, kept: nested(values), value: definitionOf(family).value(item), there } as HeldItem<F>;
  held.set(flat, { nodes, raw, made });
  return made;
};

/** An item's name as its values give it, and as shown: its own, or else that. */
export const { auto: autoNameNow, shown: nameNow } = namesIn((family, id) => itemNow(family, id)?.value);

export type Named = { id: string; name: string };
/** A family's items there, in its order, and its default ones taken out, as they are called now: the
 * same object while those are the same. */
export const familyNow = (() => {
  const last = perFamily(() => ({ there: [] as Named[], removed: [] as Named[] }));
  return (family: FamilyId) => {
    const now = { there: [] as Named[], removed: [] as Named[] };
    for (const id of orderedIds(family)) {
      const item = itemNow(family, id);
      if (item !== undefined) now[item.there ? "there" : "removed"].push({ id, name: nameNow(family, id) ?? id });
    }
    return same(last[family], now) ? last[family] : (last[family] = now);
  };
})();

/** The items there of some families, by id, as the calculations take them: the same object while
 * those are the same. */
export const libraryOf = (() => {
  const last = new Map<string, Partial<Library>>();
  return (families: readonly FamilyId[]): Partial<Library> => {
    const key = families.join();
    const now = Object.fromEntries(
      families.map((family) => [family, Object.fromEntries(familyNow(family).there.map(({ id }) => [id, itemNow(family, id)!.value]))]),
    ) as Partial<Library>;
    const before = last.get(key);
    if (before !== undefined && same(before, now)) return before;
    last.set(key, now);
    return now;
  };
})();

/** The library as it is now: each family's items there, in its order. */
export type Held = Library & {
  /** Every item, those taken out too. */
  items: Record<FamilyId, Record<string, HeldItem>>;
  /** Every item each family knows, in its order, there or not; and the default ones taken out. */
  order: Record<FamilyId, string[]>;
  removed: Record<FamilyId, string[]>;
};
/** All of it at once, for what needs all of it (an export, the sheet's structure). */
export const libraryNow = (): Held => {
  const library = {
    ...perFamily(() => ({}) as Record<string, unknown>),
    items: perFamily(() => ({}) as Record<string, HeldItem>),
    order: perFamily(orderedIds),
    removed: perFamily(() => [] as string[]),
  };
  for (const family of FAMILIES)
    for (const id of library.order[family]) {
      const item = itemNow(family, id);
      if (item === undefined) continue;
      library.items[family][id] = item;
      if (item.there) library[family][id] = item.value;
      else library.removed[family].push(id);
    }
  return library as unknown as Held;
};

/** What is at a key of the library (unset: null); undefined where there is no such setting. */
export const valueNow = (key: string): unknown => {
  const of = parseKey(key);
  return of === null ? undefined : at(itemNow(of.family, of.id)?.item, of.path);
};

// ─────────────────────────────────────────────────────────────── what it is made of

/** The settings of every item of a family that choose another item. */
const choices = perFamily((family) =>
  [...always[family].values()].flatMap(({ path, setting }) => (setting.type.is === "item" ? [{ path, family: setting.type.family }] : [])),
);
/** Where an item's changes are heard: its scope, or, where there is none, what its family has added. */
const scopeOf = (family: FamilyId, id: string) => (isDeclared(family, id) ? itemScope(family, id) : addedKey(family));
/** The families its items choose from, whatever they choose now, and those these choose from, on to
 * the end: what an item's name is made of (a view's of its pipeline's, which is of its conversions'). */
const chosenFrom = perFamily((family) => {
  const reached = new Set<FamilyId>();
  const reach = (of: FamilyId) => {
    for (const { family: next } of choices[of])
      if (!reached.has(next)) {
        reached.add(next);
        reach(next);
      }
  };
  reach(family);
  return [...reached].map(familyScope);
});
/** The scopes an item and its name are made of: its own, and those it chooses from (a view's
 * generator, whose formula says its inputs, its pipeline and its output). */
export const scopesOfItem = (family: FamilyId, id: string): string[] => [scopeOf(family, id), ...chosenFrom[family]];
/** The scopes a family's items and their names are made of. */
export const scopesOfFamily = (family: FamilyId): string[] => [familyScope(family), ...chosenFrom[family]];

/** Whether anything at a key or in a scope (of the library or not) differs from its default. */
export const differs = (path: string): boolean => Object.keys(tare.export(path).settings).length > 0;

// ─────────────────────────────────────────────────────────────── changing it

/** The setting of an item at a path, where there is one (not where the item says it is there). */
const settingAt = (family: FamilyId, id: string, path: string): Setting | undefined =>
  (always[family].get(path) ?? leavesOf(nodesNow(family, id)).find((leaf) => leaf.path === path))?.setting;

/** Writes settings of the library by key, as one change: each value as kept, or as its own, which a
 * setting that may be left unset keeps not ignored (values.ts keptOf). One just come into being (a
 * seed a formula has only now declared) is declared first. */
export const writeKeys = (values: Iterable<readonly [key: string, value: unknown]>) =>
  tare.batch(() => {
    for (const [key, value] of values) {
      const of = parseKey(key);
      if (!keys.has(key) && of !== null) declareItem(of.family, of.id);
      if (!keys.has(key)) throw new Error(`No key ${key} in the library`);
      const setting = of === null ? undefined : settingAt(of.family, of.id, of.path);
      tare.write(key, setting === undefined ? value : keptOf(setting, value));
    }
  });
export const writeKey = (key: string, value: unknown) => writeKeys([[key, value]]);

/** Writes an item's settings: those that are always there first, which say what the others are. */
const writeValues = (family: FamilyId, id: string, item: Item) => {
  const write = (leaves: Iterable<Leaf>) => {
    for (const { path } of leaves) {
      const value = at(item, path);
      if (value !== undefined) writeKey(keyOf(family, id, path), value);
    }
  };
  write(always[family].values());
  declareItem(family, id);
  write(leavesOf(nodesNow(family, id)));
};

/** The items resetting a key or scope would take out: those added (their default is not to be there)
 * that are there now, in its scope (the library's, a family's, an item's). Resetting a default item
 * never takes it out: it brings it back if anything. */
export const takenOutBy = (path: string): { family: FamilyId; id: string; name: string }[] =>
  FAMILIES.flatMap((family) =>
    familyNow(family)
      .there.filter(({ id }) => !isDefault(family, id) && (path === LIBRARY_SCOPE || path === familyScope(family) || path === itemScope(family, id)))
      .map((item) => ({ family, ...item })),
  );

/** Takes added items out of what their families know, with all that is kept of them. */
const forget = (gone: readonly { family: FamilyId; id: string }[]) => {
  for (const { family, id } of gone) {
    tare.reset(itemScope(family, id));
    tare.write(ADDED[family], (added) => Object.fromEntries(Object.entries(added).filter(([other]) => other !== id)));
    tare.write(ORDER[family], (order) => order.filter((other) => other !== id));
  }
};

/** Back to the defaults: a key, or everything in a scope. */
export const resetPath = (path: string) => {
  if (
    path !== LIBRARY_SCOPE &&
    !FAMILIES.some((family) => path === familyScope(family)) &&
    ![...keys.keys()].some((key) => key === path || key.startsWith(`${path}/`))
  )
    return;
  tare.batch(() => {
    const gone = takenOutBy(path);
    tare.reset(path);
    forget(gone);
    releaseChoices();
  });
};

// ─────────────────────────────────────────────────────────────── choices of items

/** Settings outside the library that choose an item of it (your display). */
const choosers: { family: FamilyId; chooser: Kept<string> }[] = [];
/** Registers such a setting, so it is released as the library's own are. */
export const choosesItem = (family: FamilyId, chooser: Kept<string>) => void choosers.push({ family, chooser });

/**
 * Every choice of an item that isn't there (taken out, or never imported) back to its default; where
 * that is gone too, the family's first item there; where the family has none, it is left. Runs in the
 * change that takes an item out, so one undo brings the item and the choices back; and after every
 * change of the library, for what comes in otherwise.
 */
export const releaseChoices = () => {
  const library = libraryNow();
  const release = (family: FamilyId, chosen: unknown, fallback: unknown, write: (id: string | null) => void) => {
    const there = (id: unknown): id is string => typeof id === "string" && Object.hasOwn(library[family], id);
    // Unset (where it may be, as a view's seeds' encoding) chooses nothing; so may its default.
    if (typeof chosen !== "string" || there(chosen)) return [];
    const next = there(fallback) || fallback === null ? fallback : Object.keys(library[family])[0];
    return next === undefined ? [] : [() => write(next)];
  };
  const releases = [
    ...FAMILIES.flatMap((family) =>
      Object.keys(library[family]).flatMap((id) =>
        choices[family].flatMap(({ path, family: of }) =>
          release(of, at(library.items[family][id].item, path), inEffect(defaultOf(NOW, family, id, always[family].get(path)!)), (next) =>
            writeKey(keyOf(family, id, path), next),
          ),
        ),
      ),
    ),
    // Their defaults are items (never unset): what they are released to is one.
    ...choosers.flatMap(({ family, chooser }) => release(family, tare.read(chooser), chooser.default, (next) => next !== null && tare.write(chooser, next))),
  ];
  if (releases.length > 0) tare.batch(() => releases.forEach((done) => done()));
};

// ─────────────────────────────────────────────────────────────── items in and out

/** An id for an item added: in slots, the first empty one's (nothing there, or a default item taken
 * out); else a new one. */
const newId = (family: FamilyId) => {
  if (inSlots(family)) {
    let slot = 0;
    while (isKnown(NOW, family, String(slot)) && isPresent(NOW, family, String(slot))) slot++;
    return String(slot);
  }
  const known = knownIds(family);
  let id: string;
  do id = `${family[0]}${Math.random().toString(36).slice(2, 7)}`;
  while (known.includes(id) || !isId(family, id));
  return id;
};
/** Puts an added item there: after another, or last; in slots, in its own. A default item's slot
 * takes that item back, as it comes, for what is written over it. */
const put = (family: FamilyId, id: string, record: Added[string], after: string | null = null) => {
  if (isDefault(family, id)) {
    tare.reset(itemScope(family, id));
    declareItem(family, id);
    tare.write(keyOf(family, id, PRESENT), true);
    return;
  }
  tare.write(ADDED[family], (added) => ({ ...added, [id]: record }));
  declareItem(family, id);
  tare.write(keyOf(family, id, PRESENT), true);
  if (inSlots(family)) return;
  const order = orderedIds(family).filter((other) => other !== id);
  order.splice(after === null ? order.length : order.indexOf(after) + 1, 0, id);
  tare.write(ORDER[family], order);
};
const valuesOf = (library: Held, family: FamilyId) => Object.values(library[family]) as { name: string }[];

/** A copy of an item, after it (in slots, in the first empty one), as one change: its defaults those
 * of the item it comes from, its values the item's now, its name "… (copy)" (or, where it has none,
 * none). Returns its id. */
export const duplicateItem = (family: FamilyId, of: string): string => {
  const library = libraryNow();
  const source = library.items[family][of];
  if (source === undefined) throw new Error(`No ${definitionOf(family).singular} ${of}`);
  const id = newId(family);
  const record = NOW.added(family)[of];
  tare.batch(() => {
    put(family, id, record === undefined ? { from: of } : "item" in record ? { item: record.item, copy: true } : record, of);
    const name = String(source.item.name);
    writeValues(family, id, {
      ...(definitionOf(family).copied?.(source.kept, valuesOf(library, family)) ?? source.kept),
      name: name === "" ? "" : `${name} (copy)`,
    });
  });
  return id;
};

/** A new item, last in its family (in slots, in the first empty one), as one change: the family's first
 * default as it comes, with no name (its values name it), or as its family starts one (Family.fresh).
 * Returns its id. */
export const addItem = (family: FamilyId): string => {
  const library = libraryNow();
  const id = newId(family);
  tare.batch(() => {
    put(family, id, { from: firstDefault(family) });
    writeValues(family, id, definitionOf(family).fresh?.(valuesOf(library, family)) ?? {});
  });
  return id;
};

/** Takes an item out: a default one is kept as removed (restoreItem, or resetting it, brings it
 * back), an added one goes with all that is kept of it (undo brings it back). */
export const removeItem = (family: FamilyId, id: string) =>
  tare.batch(() => {
    if (isDefault(family, id)) tare.write(keyOf(family, id, PRESENT), false);
    else forget([{ family, id }]);
    releaseChoices();
  });

/** Brings a removed default item back as it was, as one change: what it chose that was taken out
 * since released in it too (releaseChoices), so one undo takes both back. */
export const restoreItem = (family: FamilyId, id: string) =>
  tare.batch(() => {
    tare.write(keyOf(family, id, PRESENT), true);
    releaseChoices();
  });

/** Moves an item past the next one shown before or after it; in slots, into the slot before or after
 * its own, the item there (if any) into its own. */
export const moveItem = (family: FamilyId, id: string, by: -1 | 1) => {
  if (inSlots(family)) return void (Number(id) + by >= 0 && swapSlots(family, id, String(Number(id) + by)));
  const shown = familyNow(family).there.map((item) => item.id);
  const neighbour = shown[shown.indexOf(id) + by];
  if (neighbour === undefined) return;
  tare.write(
    ORDER[family],
    orderedIds(family).map((other) => (other === id ? neighbour : other === neighbour ? id : other)),
  );
};

/** Swaps what two slots hold, as one change (an empty one too): each item goes to the other's id with
 * its values; its defaults those of the item it came from (a default one's, where it was one). */
const swapSlots = (family: FamilyId, one: string, other: string) => {
  const library = libraryNow();
  const held = (id: string) => {
    const item = library.items[family][id];
    return item?.there ? { record: NOW.added(family)[id] ?? { from: id }, kept: item.kept } : null;
  };
  const moving = [
    [other, held(one)],
    [one, held(other)],
  ] as const;
  tare.batch(() => {
    for (const [slot] of moving) if (isDefault(family, slot)) tare.reset(itemScope(family, slot));
    forget(moving.flatMap(([slot]) => (isDefault(family, slot) || !isKnown(NOW, family, slot) ? [] : [{ family, id: slot }])));
    for (const [slot, content] of moving) {
      if (content === null) {
        if (isDefault(family, slot)) tare.write(keyOf(family, slot, PRESENT), false);
        continue;
      }
      put(family, slot, content.record);
      writeValues(family, slot, content.kept);
    }
    releaseChoices();
  });
};

// ─────────────────────────────────────────────────────────────── export and import

/** The order a family's items come in where nothing moved them: the library's own, then those
 * added, in their order; in slots, theirs. */
const canonical = (family: FamilyId, ids: readonly string[]) =>
  inSlots(family)
    ? [...ids].sort((a, b) => Number(a) - Number(b))
    : [...Object.keys(DEFAULTS[family]).filter((id) => ids.includes(id)), ...ids.filter((id) => !isDefault(family, id))];

/** What of an item the library comes with differs from that one, as a file says it (see file.ts):
 * the settings whose value isn't their default, null where it is unset. */
const changesOf = (library: Held, family: FamilyId, id: string): FileItem => {
  const { structure, kept } = library.items[family][id];
  return nested(
    leavesOf(settingsOf(family, structure)).flatMap((leaf) => {
      const value = at(kept, leaf.path);
      if (same(value, defaultOf(NOW, family, id, leaf))) return [];
      return [[leaf.path, writeKept(leaf.setting.type, value)] as const];
    }),
  );
};

/**
 * What of the library differs from the library as it comes, as a file (see file.ts): of the items it
 * comes with, those changed, with what changed, and those taken out, as null; every item added, all
 * of it. A family whose items were moved lists all of them, in its order (an unchanged one as {}).
 * Nothing changed, it is {}.
 */
export const exportLibrary = (): LibraryFile => {
  const library = libraryNow();
  const file: LibraryFile = {};
  for (const family of FAMILIES) {
    const there = Object.keys(library[family]);
    const unmoved = canonical(family, there);
    const moved = there.some((id, i) => unmoved[i] !== id);
    const items: [string, FileItem | null][] = [
      ...there.flatMap((id): [string, FileItem][] => {
        if (!isDefault(family, id)) return [[id, writeItem(family, library.items[family][id])]];
        const changes = changesOf(library, family, id);
        return moved || Object.keys(changes).length > 0 ? [[id, changes]] : [];
      }),
      ...library.removed[family].map((id): [string, null] => [id, null]),
    ];
    if (items.length > 0) (file as Record<string, unknown>)[family] = Object.fromEntries(items);
  }
  return file;
};

/** A file that can't be taken in, and everything wrong with it. */
export class LibraryFileError extends Error {
  readonly problems: Problem[];
  constructor(problems: Problem[]) {
    super(
      `Nothing was taken in: ${problems.length === 1 ? "a problem" : `${problems.length} problems`} in the file.\n${problems.map(({ at, problem }) => `• ${at === "" ? "" : `${at}: `}${problem}`).join("\n")}`,
    );
    this.problems = problems;
  }
}

/**
 * Takes a library file in (see file.ts), as one change, or, where anything is wrong with it, nothing
 * of it. Each item it gives becomes the file's: one the library comes with, that one with the file's
 * settings over it; one added, all of it, its values its defaults (as a copy's are the values of what
 * it was copied from). Each it gives null is taken out.
 *
 * - "add": into the library as it is; an added one of an id there already takes its place, a new one
 *   goes after those there.
 * - "replace": into the library as it comes: the library becomes the file's, what it doesn't say as
 *   the library comes.
 *
 * A family it lists all of the library's own items of (as an export does where they were moved) is
 * in its order, any others after them.
 *
 * Your display's settings, where the file has them, are no part of the library: read and checked with
 * the rest (what they choose is in the file or the library), they are given back as kept, for what
 * keeps them to take in (sheet/settings.ts importFile); null where the file has none.
 */
export const importLibrary = (file: unknown, how: "replace" | "add"): Item | null => {
  const { items, removed, display, problems } = readLibrary(file, libraryIn(how === "replace" ? AS_IT_COMES : NOW));
  if (problems.length > 0) throw new LibraryFileError(problems);
  tare.batch(() => {
    if (how === "replace") {
      const gone = takenOutBy(LIBRARY_SCOPE);
      tare.reset(LIBRARY_SCOPE);
      forget(gone);
    }
    for (const { family, id, raw, kept } of items) {
      if (isDefault(family, id)) {
        tare.reset(itemScope(family, id));
        writeValues(family, id, kept);
      } else {
        const there = isKnown(NOW, family, id);
        const order = tare.read(ORDER[family]);
        if (there) tare.reset(itemScope(family, id));
        put(family, id, { item: raw });
        if (there) tare.write(ORDER[family], order);
      }
    }
    for (const { family, id } of removed) tare.write(keyOf(family, id, PRESENT), false);
    for (const family of FAMILIES) {
      const listed = Object.keys(((file as LibraryFile)[family] ?? {}) as object);
      if (!inSlots(family) && Object.keys(DEFAULTS[family]).every((id) => listed.includes(id)))
        tare.write(ORDER[family], (order) => [...listed, ...order.filter((id) => !listed.includes(id))]);
    }
    syncLibrary();
  });
  return display;
};
