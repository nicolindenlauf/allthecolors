/**
 * Conversions: the operator performing each step of a conversion (chromatic adaptation, viewing
 * condition compensation, tone mapping, gamut mapping) and the numbers they take, named and shared as an OCIO config's view transforms are.
 * A pipeline chooses one into its working encoding and one out of it, your display one into its
 * encoding. Which encodings it goes between is theirs: what of it applies there, and whether it can be
 * made, is said where it is chosen (halts.ts), and what its operators require, by their rules.
 */
import { CalculationError, formula, maybe, widget, type ReadOf } from "@nico.lindenlauf/corollary";
import { OPERATORS } from "../../blocks/registry.ts";
import { SAME_LOOK } from "../../science/colour.ts";
import { capital, hopOf, operatorsFor, STEP_IDS, stepOf, type HopChoice, type HopId, type OperatorParam, type StepId } from "../../science/encodings/index.ts";
import { doc, entryOf, itemChosen, type EntryDef } from "../../sheet/refs.ts";
import { CITE, NAME, NOTE, parts, type Family, type Item } from "../family.ts";
import { choiceOfBlock } from "../parts/encoding.ts";
import type { ConversionPart, Node, Setting } from "../schema.ts";

type ConversionItem = { name: string; note: string; choice: HopChoice };

/** What the operators take, each once (an id names the same number for every operator taking it). */
const PARAMS: readonly OperatorParam[] = [...new Map(OPERATORS.all.flatMap((operator) => operator.params ?? []).map((p) => [p.id, p])).values()];

// A new conversion starts as the exact one: the look kept, nothing changed it needn't.
const stepSetting = (step: StepId): Setting => {
  const { name, definition, cite } = stepOf(step)!;
  return {
    id: step,
    name,
    note: definition,
    cite,
    type: { is: "choice", options: operatorsFor(step).map(choiceOfBlock) },
    default: SAME_LOOK[step],
    part: { is: "step", step },
  };
};
const paramSetting = (p: OperatorParam): Setting => ({
  id: p.id,
  name: p.name,
  note: p.definition,
  cite: p.cite,
  type: p.is === "choice" ? { is: "choice", options: p.options.map(choiceOfBlock) } : { is: "number", min: p.min, max: p.max, unit: p.unit },
  ...(p.unset === undefined ? { default: p.default } : { unset: { label: p.unset.label, means: p.unset.means, cite: p.unset.cite } }),
  part: { is: "operatorParam", param: p.id },
});
const SETTINGS: readonly Node[] = [NAME, ...STEP_IDS.map(stepSetting), ...PARAMS.map(paramSetting), NOTE, CITE];

/** A conversion's operators and what they take (what is left unset, left out), as its item has them. */
export const choiceOf = (item: Item): HopChoice => ({
  ...(Object.fromEntries(STEP_IDS.map((step) => [step, String(item[step])])) as Record<StepId, string>),
  params: Object.fromEntries(PARAMS.flatMap(({ id }) => (item[id] === null ? [] : [[id, item[id] as number | string]]))),
});

/** The entry holding a conversion's choice together, from its settings' entries: as chosen. What of it
 * doesn't apply, or breaks an operator's rules, is said where it is chosen, between two encodings. */
const choiceEntry = (widgetId: string): EntryDef => {
  const own = widget<Record<string, unknown>>(widgetId);
  return {
    id: "choice",
    kind: "hop",
    meta: doc("hopChoice", { conversion: { hop: null } }),
    // The steps are the same for every conversion: imported on purpose, an arrow to them would say nothing.
    imports: ["STEP_IDS"],
    ...formula(
      Object.fromEntries([...STEP_IDS.map((id) => [id, own.get(entryOf(id))]), ...PARAMS.map(({ id }) => [id, maybe(own.get(entryOf(id)))])]),
      (values) => {
        // One left unset is left out: what stands in for it, its operator says.
        const params = Object.fromEntries(Object.entries(values).filter(([id, value]) => !(STEP_IDS as readonly string[]).includes(id) && value !== null));
        return { ...(Object.fromEntries(STEP_IDS.map((step) => [step, values[step]])) as Record<StepId, string>), params } as HopChoice;
      },
    ),
  };
};

/** A number an operator takes, as its name says it: an option by its name, a number with its unit. */
const paramText = (p: OperatorParam, value: number | string) =>
  p.is === "choice" ? (p.options.find((option) => option.id === value)?.name.standard ?? String(value)) : `${value}${p.unit === undefined ? "" : ` ${p.unit}`}`;

export const conversions: Family<null, ConversionItem> = {
  id: "conversions",
  title: "Conversions",
  singular: "conversion",
  structure: () => null,
  settings: () => SETTINGS,
  value: (item) => ({ name: String(item.name), note: String(item.note), choice: choiceOf(item) }),
  // Each step's operator by its short name, but where another performs it (ACES 2.0 performs three),
  // each with what it takes where that isn't its default.
  autoName: ({ choice }) => {
    const takenOver = new Set(STEP_IDS.flatMap((step) => OPERATORS.get(choice[step])?.performs.slice(1) ?? []));
    return parts(
      ...STEP_IDS.filter((step) => !takenOver.has(step)).map((step) => {
        const operator = OPERATORS.get(choice[step]);
        if (operator === undefined) return choice[step];
        const taken = (operator.params ?? []).flatMap((p) => {
          const value = choice.params?.[p.id];
          return value === undefined || value === p.default ? [] : [`${p.name.standard}: ${paramText(p, value)}`];
        });
        const short = operator.short ?? operator.name.standard;
        return taken.length === 0 ? short : `${short} (${taken.join(", ")})`;
      }),
    );
  },
  entries: ({ widget: id }, settings) => [choiceEntry(id), ...settings],
};

// ─────────────────────────────────────────────────────────────── where one is chosen

/** A setting choosing the conversion of the library run at `hop` (`start`: the one it starts with). */
export const conversionSetting = (id: string, hop: HopId, start: string): Setting => {
  const { name, definition, cite } = hopOf(hop);
  return {
    id,
    name: { ...name, standard: capital(name.standard) },
    note: `${definition} A conversion of the library: the operator of each step, and what they take.`,
    cite,
    type: { is: "item", family: "conversions" },
    default: start,
  };
};
/** The entry holding the operators of the conversion a setting chooses (`chooser`, among the library's
 * conversions, `ids`), as run where `part` says: drawn with what of it applies there. */
export const chosenConversion = (id: string, part: ConversionPart & { hop: HopId }, ids: readonly string[], chooser: ReadOf<string>): EntryDef => {
  const title = `${capital(hopOf(part.hop).name.standard)}'s operators`;
  return {
    id,
    kind: "hop",
    meta: doc("hopChoice", { title, conversion: part }),
    ...formula({ chosen: maybe(itemChosen<{ choice: HopChoice }>("conversions", ids, title, chooser).get("choice")) }, ({ chosen }) => {
      if (chosen === null) throw new CalculationError("The conversion chosen isn't in the library");
      return chosen;
    }),
  };
};
