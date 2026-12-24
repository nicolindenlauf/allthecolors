/**
 * Every standard against its source's own figures (reference-values.json): what goes in, in one encoding,
 * what comes out in another, by which operators, and where the source prints it. A figure is right to its
 * last digit; one its source got wrong, or printed finer than it holds, says so (`note`). Where a source
 * prints none, another implementation stands in (`standIn`).
 *
 * `rows`: [in, out]; one number stands for a grey, the same in every channel. `scale`: what the source
 * writes the signal's 1 as (a code). `by`: the operators; none given converts nothing. `of`: the
 * building block it is a value of.
 */
import { expect, it } from "vitest";
import { COLOUR_MODELS, OPERATORS, TRANSFER_FUNCTIONS } from "../blocks/registry.ts";
import type { Numbers } from "./chain/chain.ts";
import { conversionOf, seedFromText } from "./colour.ts";
import { channelsOf, fromPreset, type Encoding, type HopChoice } from "./encodings/index.ts";
import table from "./reference-values.json";
import { SOURCES } from "./sources.ts";

type Reference = {
  of: string;
  from: string;
  to: string;
  by?: Partial<HopChoice>;
  scale?: number;
  cite: { source: string; at?: string };
  standIn?: string;
  note?: string;
  rows: [number | string | number[], string | string[]][];
};
const ENCODINGS = table.encodings as unknown as Record<string, { like: string } & Partial<Encoding>>;
const VALUES = table.values as unknown as Reference[];
const NOTHING: HopChoice = { chromaticAdaptation: "none", appearance: "colorimetric", toneMapping: "absolute", gamutMapping: "keep" };

const encodingOf = (name: string): Encoding => {
  if (!(name in ENCODINGS)) return fromPreset(name);
  const { like, ...fields } = ENCODINGS[name];
  return { ...fromPreset(like), ...fields };
};
/** Half its last digit: how far a figure may be from what it rounds. */
const within = (figure: string) => {
  const [digits, exponent = "0"] = figure.split("e");
  return 0.500001 * 10 ** (Number(exponent) - (digits.split(".")[1]?.length ?? 0));
};
const each = <T>(value: T | T[], n: number) => (Array.isArray(value) ? value : Array.from({ length: n }, () => value));

it("every standard gives what its source prints, to the last digit", () => {
  const wrong: string[] = [];
  for (const { of, from: source, to: target, by, scale = 1, rows } of VALUES) {
    const [from, to] = [encodingOf(source), encodingOf(target)];
    let go: (coords: Numbers) => Numbers;
    try {
      ({ go } = conversionOf("output", from, to, { ...NOTHING, ...by }, false));
    } catch (e) {
      wrong.push(`${of}, ${source} → ${target}: ${(e as Error).message}`);
      continue;
    }
    for (const [given, printed] of rows) {
      const coords = typeof given === "string" ? seedFromText(given)!.coords : each(given, channelsOf(from).length);
      const got = go(coords).map((v) => v * scale);
      const right = each(printed, channelsOf(to).length).every((figure, i) => Math.abs(got[i] - Number(figure)) <= within(figure));
      if (!right) wrong.push(`${of}, ${source} → ${target}: ${JSON.stringify(given)} gives ${got.join(" ")}, not ${[printed].flat().join(" ")}`);
    }
  }
  expect(wrong).toEqual([]);
});

it("every transfer function, colour model and operator has a value to be right by", () => {
  const valued = new Set(VALUES.map(({ of }) => of));
  // Nothing done, or R, G and B as they are: no figure to print.
  const nothing = ["linear", "rgb", "none", "colorimetric", "absolute", "keep"];
  const all = [...TRANSFER_FUNCTIONS.ids, ...COLOUR_MODELS.ids, ...OPERATORS.ids];
  expect(all.filter((id) => !valued.has(id) && !nothing.includes(id))).toEqual([]);
  expect(VALUES.filter(({ cite }) => !(cite.source in SOURCES)).map(({ of }) => of)).toEqual([]);
});
