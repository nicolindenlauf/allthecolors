/** Diagrams: what every view draws, a diagram the app has (diagrams/) and its settings. */
import { formula, widget } from "@nico.lindenlauf/corollary";
import { DIAGRAMS } from "../../diagrams/registry.ts";
import { doc, entryOf } from "../../sheet/refs.ts";
import { CITE, NAME, NOTE, parts, type Family } from "../family.ts";
import { choiceOfBlock } from "../parts/encoding.ts";
import { startOf, type Setting } from "../schema.ts";

/** `settings`: every one its type has, null where left unset. */
export type DiagramItem = { name: string; note: string; type: string; settings: Record<string, unknown> };
export type DiagramEntries = { type: string; settings: Record<string, unknown> };

const TYPE: Setting = {
  id: "type",
  name: { standard: "Type" },
  note: "What it plots. Each type has settings of its own, below.",
  type: { is: "choice", options: DIAGRAMS.all.map(choiceOfBlock) },
};
const settingsOf = (type: unknown) => DIAGRAMS.get(type)?.settings ?? [];

export const diagrams: Family<{ type: string }, DiagramItem> = {
  id: "diagrams",
  title: "Diagrams",
  singular: "diagram",
  structure: (item) => ({ type: String(item("type")) }),
  settings: (structure) => {
    const own = settingsOf(structure?.type);
    return [NAME, TYPE, ...(own.length === 0 ? [] : [{ id: "settings", name: { standard: "Settings" }, settings: own }]), NOTE, CITE];
  },
  value: (item) => {
    const given = (item.settings ?? {}) as Record<string, unknown>;
    return {
      name: String(item.name),
      note: String(item.note),
      type: String(item.type),
      settings: Object.fromEntries(settingsOf(item.type).map((s) => [s.id, given[s.id] ?? startOf(s)])),
    };
  },
  // Its type, and what its settings are, where they aren't as they start.
  autoName: ({ type, settings }) =>
    parts(
      DIAGRAMS.get(type)?.name.standard ?? type,
      ...settingsOf(type).map((s, i) => {
        const value = settings[s.id];
        if (s.type.is !== "choice" || (i > 0 && value === startOf(s))) return null;
        return value === null
          ? `${s.name.standard.toLowerCase()} ${s.unset?.label}`
          : (s.type.options.find((o) => o.id === value)?.name.standard ?? String(value));
      }),
    ),
  entries: ({ widget: id, structure }, settings) => {
    const own = widget<Record<string, unknown>>(id);
    return [
      ...settings,
      {
        id: "settings",
        kind: "record",
        meta: doc("diagramSettings"),
        // One left unset is none: its type says what that means.
        ...formula(
          Object.fromEntries(settingsOf(structure.type).map((s) => [s.id, { ...own.get(entryOf(`settings/${s.id}`)), maybe: true as const }])),
          (settings) => settings,
        ),
      },
    ];
  },
};
