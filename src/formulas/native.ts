/**
 * The functions formulas call that the app brings (native/: a file each), beside math.js's own and the
 * library's, which are written in the formula language.
 */
import { collect, type Files } from "../blocks/collect.ts";
import type { FormulaFunction } from "./native/define.ts";

export const FORMULA_FUNCTIONS = collect("formula function", import.meta.glob("./native/*.ts", { eager: true }) as Files<FormulaFunction>);
