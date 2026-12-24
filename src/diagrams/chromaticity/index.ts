/**
 * The chromaticity diagram: each colour's chromaticity, among the colour gamut of each encoding the
 * view is in (your display's the page adds) and the output's colour space primaries (the container)
 * where they differ from its gamut, on CIE 1931 xy or CIE 1976 u′v′ (projections.ts: the page
 * projects it).
 */
import { figuresOf, type Encoding } from "../../science/encodings/index.ts";
import { xyOf, type Chromaticities, type Xy } from "../../science/linear.ts";
import { defineDiagram } from "../define.ts";
import {
  backdropPeak,
  backdropSetting,
  containerOf,
  gamutOf,
  inPlay,
  marksOf,
  ON_HOVER,
  RINGED,
  samePrimaries,
  volumeOf,
  type Mark,
  type Together,
  type Volume,
} from "../output.ts";
import { PROJECTIONS } from "./projections.ts";

export type Chromaticity = {
  projection: string;
  /** The output: what the colours' light is in; and the chromaticity of its medium's white. */
  output: Encoding;
  white: Xy;
  /** What the output holds, up to the backdrop's brightness: the horseshoe is drawn within it (null: no
   * primaries bound it, so none is drawn). */
  volume: Volume | null;
  /** The colour gamut of each encoding the view is in (one for those of the same primaries): the
   * input's, the working one's, the output's. */
  gamuts: Together<Chromaticities>[];
  /** The output's colour space primaries, where they differ from its gamut. */
  container: Chromaticities | null;
  /** Each colour's chromaticity as shown (null: no light). */
  marks: (Mark & { xy: Xy | null })[];
};

export default defineDiagram<Chromaticity>({
  id: "chromaticity",
  order: 20,
  name: { standard: "Chromaticity" },
  definition:
    "Each colour's chromaticity, among the colour gamuts of the encodings the view is in and the output's colour space primaries, over every visible one as the output holds it. Luminance is left out.",
  legend: `Horseshoe: the spectrum locus, each chromaticity as the output holds it (white added outside its gamut), as bright as the backdrop setting says. Outlines: the colour gamut of each encoding the view is in (one for those the same), bold the output's, dashed your display's, thin the input's and working one's; muted, the output's primaries where they differ from its gamut. Dashed circle: ${RINGED}. ${ON_HOVER} All of it drawn as your display can show it.`,
  settings: [
    {
      id: "projection",
      name: { standard: "Drawn in" },
      note: "The plane chromaticities are drawn on.",
      type: { is: "choice", options: PROJECTIONS.map(({ id, name, definition, cite }) => ({ id, name, definition, cite })) },
      default: PROJECTIONS[0].id,
    },
    backdropSetting,
  ],
  of: (from, { projection, backdrop }) => {
    const { shown } = from;
    const output = shown.encoding;
    const [gamut, container] = [gamutOf(output), containerOf(output)];
    return {
      projection: String(projection),
      output,
      white: figuresOf(output).medium.whitePoint,
      volume: volumeOf(output, backdropPeak(backdrop, shown)),
      gamuts: inPlay(from, (e) => gamutOf(e)?.primaries ?? null, samePrimaries),
      container: container === null || (gamut !== null && samePrimaries(container.primaries, gamut.primaries)) ? null : container.primaries,
      marks: marksOf(shown).map((mark) => ({ ...mark, xy: xyOf(mark.xyz) })),
    };
  },
  cite: [{ source: "cie15", at: "chromaticity coordinates", secondHand: true }, { source: "locus" }],
});
