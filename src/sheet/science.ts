/** The Science widget: the methods every stage calls, each a function value, its formula written out
 * and its sources (refs.ts: Science). */
import { CalculationError, formula, withCode, type EntryDef, type WidgetDef } from "@nico.lindenlauf/corollary";
import { DIAGRAMS } from "../diagrams/registry.ts";
import { bindFunctions, compileFormula, declarationOf, describeFunction } from "../formulas/index.ts";
import { overridden } from "../library/parts/encoding.ts";
import * as stages from "../science/pipeline.ts";
import type { DocKey } from "./docs.ts";
import { doc, group, type Science } from "./refs.ts";

/** A function whose errors fail the value calling it (CalculationError) instead of the engine, shown
 * as the function's own code. */
const calculating = <A extends unknown[], R>(fn: (...args: A) => R): ((...args: A) => R) =>
  withCode((...args: A) => {
    try {
      return fn(...args);
    } catch (e) {
      if (e instanceof CalculationError) throw e;
      throw new CalculationError((e as Error).message);
    }
  }, fn.toString());

const diagram: Science["diagram"] = (type, from, settings) => ({ type, view: DIAGRAMS.of(type).of(from, settings) });

/** A method: its formula reads nothing and gives a function it imports (`imported`: the function, or the module it is of), made
 * `calculating`. Both are imported on purpose (SlotDef.imports): no arrow leads to them. */
const method = (id: keyof Science, key: DocKey, fn: () => unknown, imported: string): EntryDef => ({
  id,
  kind: "function",
  renderer: "method",
  meta: doc(key),
  imports: ["calculating", imported],
  ...formula({}, fn),
});

export const scienceWidget: WidgetDef = {
  id: "science",
  links: true,
  meta: { title: "Science", note: "The methods every stage calls: hover one for its arrows to what calls it." },
  entries: [
    group("language", "Formulas", [
      method("compile", "sCompile", () => calculating(compileFormula), "compileFormula"),
      method("declare", "sDeclare", () => calculating(declarationOf), "declarationOf"),
      method("bindFunctions", "sBindFunctions", () => calculating(bindFunctions), "bindFunctions"),
      method("describeFunction", "sDescribeFunction", () => calculating(describeFunction), "describeFunction"),
    ]),
    group("input", "Input", [method("seedsStage", "sSeeds", () => calculating(stages.seedsStage), "stages")]),
    group("working", "Working", [
      method("intoWorking", "sIntoWorking", () => calculating(stages.intoWorking), "stages"),
      method("runPalette", "sPalette", () => calculating(stages.runPalette), "stages"),
    ]),
    group("output", "Output", [
      method("intoOutput", "sIntoOutput", () => calculating(stages.intoOutput), "stages"),
      method("deltas", "sDeltas", () => calculating(stages.deltas), "stages"),
    ]),
    group("display", "Your display", [
      method("overridden", "sOverridden", () => calculating(overridden), "overridden"),
      method("displayStage", "sDisplay", () => calculating(stages.displayStage), "stages"),
    ]),
    group("steps", "Steps", [method("stepView", "sStep", () => calculating(stages.stepView), "stages")]),
    group("diagrams", "Diagrams", [method("diagram", "sDiagram", () => calculating(diagram), "diagram")]),
  ],
};
