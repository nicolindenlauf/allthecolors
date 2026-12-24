/** Generators: what a generator is and where its method is published (its note and sources), what it
 * requires of the working encoding it works in (rules of the encodings' kind), and its formula (its
 * seeds, its parameters and its lines). */
import { formula, widget } from "@nico.lindenlauf/corollary";
import { bodyOf, declared, type Compiled, type Declaration } from "../../formulas/index.ts";
import { FORMULA_LANGUAGE } from "../../formulas/math.ts";
import { modelName } from "../../science/colour.ts";
import { doc, functions, science, type EntryDef } from "../../sheet/refs.ts";
import { CITE, NAME, NOTE, type Family } from "../family.ts";
import type { Setting } from "../schema.ts";
import type { ItemRule } from "../values.ts";

export type Generator = { name: string; note: string; requires: ItemRule[]; formula: string };
/** A generator's entries others read. */
export type GeneratorEntries = { requires: ItemRule[]; formula: string; declaration: Declaration; compiled: Compiled };

const REQUIRES: Setting = {
  id: "requires",
  name: { standard: "Requires" },
  note: 'What it requires of the working encoding it works in: rules of the encodings\' kind ({"field": "colourModel", "in": ["oklch"], "reason": "… {colourModel=} isn\'t OKLCh", "cite": […]}, or a "formula" over the fields; a reason names a field as {field}, its value as {field=}), merged onto theirs. A working encoding breaking one isn\'t valid for it: a view stops there, saying why, until that encoding is changed. None: it works in any.',
  cite: [{ source: "iso22028_1", at: "3.9" }],
  type: { is: "rules" },
  default: [],
};
const FORMULA: Setting = {
  id: "formula",
  name: { standard: "Formula" },
  note: doc("formula").note,
  cite: FORMULA_LANGUAGE.cite,
  type: { is: "formula" },
};

/** Longest a generator's formula line runs in its name. */
const LINE = 60;
const lastLine = (text: string) => {
  const lines = text
    .split(/[\n;]/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l !== "" && !l.startsWith("#"));
  const last = lines[lines.length - 1] ?? "";
  return last.length > LINE ? `${last.slice(0, LINE - 1)}…` : last;
};

export const generators: Family<null, Generator> = {
  id: "generators",
  title: "Generators",
  singular: "generator",
  byName: true,
  structure: () => null,
  settings: () => [NAME, NOTE, CITE, REQUIRES, FORMULA],
  value: (item) => ({
    name: String(item.name),
    note: String(item.note),
    requires: (item.requires ?? []) as ItemRule[],
    formula: String(item.formula ?? ""),
  }),
  // The colour models it requires, where it names them, and its last line, the colour it gives.
  autoName: ({ requires, formula }) => {
    const models = requires.flatMap((rule) =>
      "field" in rule && rule.field === "colourModel" && rule.in !== undefined ? [rule.in.map(modelName).join(" or ")] : [],
    );
    const body = declared(formula) === null ? lastLine(formula) || "(no formula yet)" : lastLine(bodyOf(formula)) || "(no colour yet)";
    return models.length === 0 ? body : `${models.join(", ")}: ${body}`;
  },
  // After its formula, what that declares and the formula compiled.
  entries: ({ widget: id }, settings) => {
    const own = widget<GeneratorEntries>(id);
    const made: EntryDef[] = [
      {
        id: "declaration",
        kind: "declaration",
        meta: doc("declaration"),
        ...formula({ text: own.get("formula"), declare: science.get("declare") }, ({ text, declare }) => declare(text)),
      },
      {
        id: "compiled",
        kind: "function",
        renderer: "compiled",
        meta: doc("compiled"),
        ...formula({ text: own.get("formula"), all: functions.get("all"), compile: science.get("compile") }, ({ text, all, compile }) => compile(text, all)),
      },
    ];
    return settings.flatMap((entry) => (entry.id === FORMULA.id ? [entry, ...made] : [entry]));
  },
};
