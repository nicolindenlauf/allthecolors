/**
 * The volume: each colour in three dimensions, brightness too, among the solids of the colour gamut of
 * each encoding the view is in (from its black to its medium's white; a scene's, to its diffuse
 * white) and of the output's colour space primaries (up to its signal's range), in ITP or OKLab
 * (spaces.ts). Your display's solid the page adds.
 */
import { figuresOf, type Encoding } from "../../science/encodings/index.ts";
import { defineDiagram } from "../define.ts";
import { containerOf, gamutOf, inPlay, marksOf, ON_HOVER, primariesName, RINGED, type Mark, type Solid, type Together } from "../output.ts";
import { SPACES } from "./spaces.ts";

/** An encoding's solid; a scene's (`scene`: no medium of its own) goes to its diffuse white. */
export type Bounds = Solid & { scene: boolean };
/** An encoding's colour gamut, or its container, as a solid; null where it has none. */
export const boundsOf = (e: Encoding, solid = gamutOf(e)): Bounds | null => solid && { ...solid, scene: !figuresOf(e).picture };
export const sameBounds = (a: Bounds, b: Bounds) => JSON.stringify(a) === JSON.stringify(b);
/** What a solid is of: its primaries, and where it stops if that isn't a medium's white. */
export const solidName = ({ primaries, ceiling, scene }: Bounds) => `${primariesName(primaries)}${scene ? `, to its diffuse white, ${ceiling} cd/m²` : ""}`;

export type VolumeView = {
  space: string;
  /** The colour gamut's solid of each encoding the view is in (one for those the same): the input's,
   * the working one's, the output's. */
  solids: Together<Bounds>[];
  /** The output's colour space primaries up to its signal's range, where they differ from its gamut. */
  container: Bounds | null;
  marks: Mark[];
  /** The output encoding: what its light is in, and drawn from on your display. */
  output: Encoding;
};

export default defineDiagram<VolumeView>({
  id: "volume",
  order: 30,
  name: { standard: "Volume (3D)" },
  definition:
    "Each colour in three dimensions, brightness too, among the solids of the colour gamuts of the encodings the view is in and your display: what the other diagrams flatten.",
  legend: `Solids: the colour gamut of each encoding the view is in, black to its medium's white (a scene's to its diffuse white; one for those the same), the output's shaded, your display's with dashed edges; the output's primaries (to its signal's range) where they differ from its gamut. A colour outside a solid can't be shown by it as it is. Drag to turn it, scroll to zoom, right-drag to move it, right-click to reset: every view's with it. Ringed (a wire sphere round it): ${RINGED}. ${ON_HOVER} All of it drawn as your display can show it.`,
  settings: [
    {
      id: "space",
      name: { standard: "Drawn in" },
      note: "The colour space whose three axes the volume is drawn on.",
      type: { is: "choice", options: SPACES.map(({ id, name, definition, cite }) => ({ id, name, definition, cite })) },
      default: SPACES[0].id,
    },
  ],
  of: (from, { space }) => {
    const { shown } = from;
    const output = shown.encoding;
    const [gamut, container] = [boundsOf(output), boundsOf(output, containerOf(output))];
    return {
      space: String(space),
      solids: inPlay(from, (e) => boundsOf(e), sameBounds),
      container: gamut !== null && container !== null && sameBounds(container, gamut) ? null : container,
      marks: marksOf(shown),
      output,
    };
  },
  cite: [{ source: "bt2124" }, { source: "oklab" }],
});
