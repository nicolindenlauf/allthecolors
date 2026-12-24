/** Functions: what the formulas call, written in the formula language (formulas/functions.ts). */
import { formula, widget } from "@nico.lindenlauf/corollary";
import type { LibraryFunction } from "../../formulas/index.ts";
import { FORMULA_LANGUAGE } from "../../formulas/math.ts";
import { doc, functions as bound, science } from "../../sheet/refs.ts";
import { CITE, NAME, NOTE, type Family } from "../family.ts";

export type FunctionItem = { name: string; note: string; definition: string };

/** What a new function starts as. */
const NEW_FUNCTION = "newFunction(c) = c";
const HEAD = /^(\s*)([A-Za-z][A-Za-z0-9_]*)(\s*\()/;
/** A function's text, called what no other is (its name, numbered where it is taken: the formulas call
 * the first of a name, and another says so). */
const freelyNamed = (definition: string, taken: readonly FunctionItem[]) => {
  const names = new Set(taken.map((f) => HEAD.exec(f.definition)?.[2]));
  return definition.replace(HEAD, (_, before: string, base: string, after: string) => {
    let name = base;
    for (let k = 2; names.has(name); k++) name = `${base}${k}`;
    return `${before}${name}${after}`;
  });
};

const DEFINITION = {
  id: "definition",
  name: { standard: "Definition" },
  note: doc("definition").note,
  cite: FORMULA_LANGUAGE.cite,
  type: { is: "definition" },
} as const;

export const functions: Family<null, FunctionItem> = {
  id: "functions",
  title: "Functions",
  singular: "function",
  structure: () => null,
  settings: () => [NAME, DEFINITION, NOTE, CITE],
  value: ({ name, note, definition }) => ({ name: String(name), note: String(note), definition: String(definition ?? "") }),
  // Its call: its first line up to its "=" ("rotateHue(c, degrees)").
  autoName: ({ definition }) => {
    const head = /^\s*([A-Za-z][A-Za-z0-9_]*\s*\([^)]*\))/.exec(definition)?.[1];
    return head === undefined ? "(no function yet)" : head.replace(/\s+/g, " ").replace(/\(\s*/, "(").replace(/\s*\)/, ")");
  },
  entries: ({ widget: id }, [text, ...settings]) => [
    text,
    {
      id: "compiled",
      kind: "function",
      renderer: "compiled",
      meta: doc("functionCompiled"),
      ...formula(
        {
          text: widget<{ definition: string; compiled: LibraryFunction }>(id).get("definition"),
          all: bound.get("all"),
          describe: science.get("describeFunction"),
        },
        ({ text, all, describe }) => describe(text, all),
      ),
    },
    ...settings,
  ],
  fresh: (taken) => ({ definition: freelyNamed(NEW_FUNCTION, taken), note: "", cite: [] }),
  copied: (item, taken) => ({ ...item, definition: freelyNamed(String(item.definition), taken) }),
};
