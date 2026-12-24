/**
 * The sheet, built from the library's structure (structure.ts): a widget per item and the widgets
 * reading them all (widgets.ts), the Views table (views.ts), and the methods every stage calls
 * (science.ts). The page and the calculation workers both import it: formulas are functions, and
 * functions can't be sent.
 */
import type { SharedConfig, SheetDef } from "@nico.lindenlauf/corollary";
import { FAMILIES } from "../library/schema.ts";
import { KINDS, LANGUAGE } from "./kinds.ts";
import { scienceWidget } from "./science.ts";
import type { Structure } from "./structure.ts";
import { viewsTable } from "./views.ts";
import { displayWidget, functionsWidget, itemWidget } from "./widgets.ts";

export const SHEET_ID = "colours";

const sheetOf = (structure: Structure): SheetDef => ({
  data: {},
  tables: [viewsTable(structure)],
  widgets: [
    ...FAMILIES.flatMap((family) => structure[family].map((item) => itemWidget(family, item, structure))),
    functionsWidget(structure),
    displayWidget(structure),
    scienceWidget,
  ],
});

const made = new Map<string, SheetDef>();
/** The sheet of a structure: the same object each time it is asked for with the same one. */
export const madeSheet = (structure: Structure): SheetDef => {
  const key = JSON.stringify(structure);
  let sheet = made.get(key);
  if (sheet === undefined) made.set(key, (sheet = sheetOf(structure)));
  return sheet;
};

export const SHARED: SharedConfig = {
  kinds: KINDS,
  language: LANGUAGE,
  sheets: async (id, params) => {
    if (id !== SHEET_ID) throw new Error(`No sheet ${id}`);
    return madeSheet(params as Structure);
  },
};
