import { COLOUR_MODELS } from "../../blocks/registry.ts";
import { seenIn } from "../../science/chain/space.ts";
import { conversionOf, encodingKey, encodingName, makeColour, type Colour } from "../../science/colour.ts";
import { deltaEitp, itpIn } from "../../science/delta-e.ts";
import { decode, figuresOf, type Encoding } from "../../science/encodings/index.ts";
import { xyToXYZ, type Vec3 } from "../../science/linear.ts";
import { isNoticeable } from "../../science/pipeline.ts";
import { check } from "../check.ts";
import { defineFormulaFunction, type ViewOutput } from "./define.ts";

/** A grid's colours, and what is to say of them. */
type Grid = { colours: readonly Colour[]; note: string | null };
const grids = new Map<string, Grid>();
/** The cube the view's display can be sent, k a side, each in the working encoding, as its seeds
 * are. */
const gridOf = ({ encoding, choice }: ViewOutput, k: number, working: Encoding): Grid => {
  const key = `${encodingKey(encoding)}|${JSON.stringify(choice)}|${k}|${encodingKey(working)}`;
  let grid = grids.get(key);
  if (grid === undefined) {
    const figures = figuresOf(encoding);
    const { gamut, medium, transfer } = figures;
    if (gamut === null || transfer === null)
      throw new Error(`grid(): ${encodingName(encoding)} has no cube of signals: it needs a gamut and a transfer function`);
    // Its display's RGB signals: on the primaries it shows (its gamut), whatever the encoding's own.
    const { link } = seenIn({ ...figures, model: COLOUR_MODELS.of("rgb"), primaries: gamut, white: medium.whitePoint });
    const top = link.go(xyToXYZ(medium.whitePoint, medium.white));
    const { go, undoLight } = conversionOf("output", working, encoding, choice, false);
    const steps = top.map((signal) => Array.from({ length: k }, (_, i) => (signal * i) / (k - 1)));
    const signals = steps.reduce<number[][]>((so, channel) => so.flatMap((v) => channel.map((signal) => [...v, signal])), [[]]);
    const asked = signals.map((v) => link.back(v) as Vec3);
    const colours = asked.map((light) => makeColour(working, undoLight(light)));
    // Not all a display can be sent comes out of a conversion, and a method's own inverse may be approximate
    // (ACES 2.0's): there the way back ends on another colour.
    const itp = itpIn(encoding);
    const off = colours.map(({ coords }, i) => deltaEitp(itp(asked[i]), itp(decode(encoding, go(coords))))).filter(isNoticeable);
    const note =
      off.length === 0
        ? null
        : `grid(${k}): ${off.length} of its ${colours.length} colours come out as others, by up to ΔE ITP ${Math.max(...off).toFixed(1)}: this output conversion gives them for no colour, or its own inverse misses them.`;
    grids.set(key, (grid = { colours: Object.freeze(colours), note }));
  }
  return grid;
};

export default defineFormulaFunction({
  id: "grid",
  order: 40,
  name: { standard: "Grid of colours" },
  definition:
    "The RGB cube the view's display can be sent, as Glasbey et al. search theirs (every code value of an sRGB monitor): k values a side, evenly spaced in its output's signal from black to its medium's white (an HDR display's peak), on the primaries it shows (its gamut), each taken back through the view's output conversion undone into the working encoding, as the seeds are. Sent, each is rounded to the code nearest it, as every colour is. One the output conversion gives for no colour, or whose own inverse misses it, is there all the same, as the colour the way back ends on; a note under the view says how many.",
  args: ["k"],
  tex: "\\operatorname{grid}\\left(${args[0]}\\right)",
  call: ({ output, working, note }, k) => {
    const sides = check<number>("grid", k, (v) => Number.isInteger(v) && (v as number) >= 2 && (v as number) <= 40, "k must be a whole number from 2 to 40");
    const { colours, note: said } = gridOf(output, sides, working);
    if (said !== null) note(said);
    return colours;
  },
  cite: [{ source: "glasbey2007", at: "§2.2" }],
});
