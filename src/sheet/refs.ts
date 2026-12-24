/**
 * What the sheet's parts name of each other: the widgets' ids, and the methods and functions every
 * family's widget and the Views table read (science.ts, families/functions.ts).
 */
import {
  formula,
  input,
  widget,
  widgetFamily,
  withCode,
  type ColumnDef,
  type EntryDef,
  type EntryGroupDef,
  type GroupMeta,
  type ReadOf,
  type SlotMeta,
} from "@nico.lindenlauf/corollary";
import type { bindFunctions, compileFormula, declarationOf, describeFunction, Functions } from "../formulas/index.ts";
import type { DiagramInput } from "../diagrams/define.ts";
import type { DIAGRAMS } from "../diagrams/registry.ts";
import type { overridden } from "../library/parts/encoding.ts";
import { isGroup, sharedUnset, startOf, type FamilyId, type Group, type Node, type Setting } from "../library/schema.ts";
import { linkOf, problemOf, type ItemCite } from "../library/values.ts";
import type * as stages from "../science/pipeline.ts";
import { DOCS, type DocKey } from "./docs.ts";

export type Entries = (EntryDef | EntryGroupDef)[];

/** The widget of an item of the library. */
const PREFIX: Record<FamilyId, string> = {
  pipelines: "pipe",
  generators: "gen",
  functions: "fn",
  encodings: "enc",
  conversions: "conv",
  diagrams: "diag",
  views: "view",
};
export const widgetIdOf = (family: FamilyId, id: string) => `${PREFIX[family]}-${id}`;

/** The widget of an item of a family (`ids`, those there) that a value names by its id (`chooser`:
 * a column of the row, or a widget's entry), read as a widget is; none for an id that isn't there.
 * `title`: what the chosen one is to the value reading it. */
export const itemChosen = <V>(family: FamilyId, ids: readonly string[], title: string, chooser: ReadOf<string>) => {
  const there = new Set(ids);
  return widgetFamily<V>([...ids], (id) => widgetIdOf(family, id), { meta: { title } }).by(chooser, (id) => (there.has(id) ? id : null));
};

/** The methods the stages call: each a function value, its formula written out and its sources. */
export type Science = {
  compile: typeof compileFormula;
  declare: typeof declarationOf;
  bindFunctions: typeof bindFunctions;
  describeFunction: typeof describeFunction;
  seedsStage: typeof stages.seedsStage;
  intoWorking: typeof stages.intoWorking;
  runPalette: typeof stages.runPalette;
  intoOutput: typeof stages.intoOutput;
  stepView: typeof stages.stepView;
  displayStage: typeof stages.displayStage;
  overridden: typeof overridden;
  deltas: typeof stages.deltas;
  diagram: (type: (typeof DIAGRAMS.ids)[number], from: DiagramInput, settings: Record<string, unknown>) => DiagramValue;
};
/** A diagram as the sheet holds it: its type, and what that calculated (or why it can't be). */
export type DiagramValue = { type: string; view: unknown };
export const science = widget<Science>("science");

/** The library's functions together: the widget every formula reads them from. */
export const FUNCTIONS_WIDGET = "functions";
export const functions = widget<{ all: Functions }>(FUNCTIONS_WIDGET);

/** A value's doc as its meta: its sources as their links. */
export const doc = (key: DocKey, more: object = {}) => {
  const { cite, ...said }: { cite?: readonly ItemCite[] } & Omit<(typeof DOCS)[DocKey], "cite"> = DOCS[key];
  return { ...said, ...(cite === undefined ? {} : { sources: cite.map(linkOf) }), ...more };
};
export const group = (id: string, title: string, entries: Entries): EntryGroupDef => ({ id, meta: { title }, entries });

// ─────────────────────────────────────────────────────────────── settings as entries

/** A setting's entry in its widget: its path, ":" between its parts (corollary joins ids with "." and
 * "/"). */
export const entryOf = (path: string) => path.replaceAll("/", ":");
/** A group's: apart from an entry of the same path (a conversion's settings, and the choice they make). */
export const groupOf = (path: string) => `group:${entryOf(path)}`;

/** What stands in for a setting left unset, read in the sheet: from where, and how it is taken of it
 * (and that as it is written out, the read named `inherited`). */
// oxlint-disable-next-line typescript/no-explicit-any
export type StandIn = { from: any; take?: (from: any) => unknown; code?: string };

const said = ({ name, note, cite }: Node) => ({
  title: name.standard,
  terms: name,
  note,
  ...(cite === undefined ? {} : { sources: cite.map((each) => linkOf(each as ItemCite)) }),
});
/** What a setting, or a group of them, says of itself, wherever it is drawn. */
export const settingMeta = (setting: Setting, path: string): SlotMeta => ({
  ...said(setting),
  ...(setting.name.resolve === undefined ? {} : { resolve: setting.name.resolve }),
  ...(setting.tex === undefined ? {} : { tex: setting.tex }),
  setting,
  path,
});
export const groupMeta = (group: Group): GroupMeta => ({ ...said(group), unset: sharedUnset(group) });

/**
 * Settings as a widget's entries: one per setting, grouped as they are, each entered at its key in
 * tare (`key` of its path: SlotMeta.key), which is all that ties the two (settings.ts). Its value is
 * what is entered, or, left unset, what stands in for it where the sheet reads that (`standIn`), else
 * none.
 */
export const settingEntries = (
  nodes: readonly Node[],
  key: (path: string) => string,
  standIn: (path: string) => StandIn | null = () => null,
  under = "",
): Entries =>
  nodes
    .filter((node) => !(under === "" && node.id === "name"))
    .map((node): EntryDef | EntryGroupDef => {
      const path = `${under}${node.id}`;
      if (isGroup(node))
        return { id: groupOf(path), meta: { ...groupMeta(node), keys: [key(path)] }, entries: settingEntries(node.settings, key, standIn, `${path}/`) };
      const inherited = node.unset === undefined ? null : standIn(path);
      const own = input<unknown>(startOf(node), { takes: (value): value is unknown => value === null || problemOf(node.type, value) === null });
      const take = inherited?.take;
      return {
        id: entryOf(path),
        kind: "setting",
        meta: { ...settingMeta(node, path), key: key(path) },
        ...(inherited === null
          ? formula({ own }, ({ own }) => own)
          : take === undefined
            ? formula({ own, inherited: inherited.from }, ({ own, inherited }) => own ?? inherited)
            : formula(
                { own, inherited: inherited.from },
                withCode(({ own, inherited }) => own ?? take(inherited), `({ own, inherited }) => own ?? ${inherited.code}`),
              )),
      };
    });
export type { ColumnDef, EntryDef, EntryGroupDef };
