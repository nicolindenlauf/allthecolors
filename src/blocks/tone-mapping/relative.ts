import type { Cited } from "../../science/described.ts";
import { defineOperator } from "../define.ts";

const ISO_18619: Cited = [
  {
    source: "iso18619",
    verify:
      "That ISO 18619 scales in XYZ toward the white by (1 − Y of the target's black) / (1 − Y of the source's), each relative to the white, as Adobe's black point compensation it standardises.",
  },
  { source: "iccSrgbSpec", at: "B.1, note: black point compensation as specified in ISO 18619" },
];

/** An encoding's black, where it is compensated for: what its values' 0 is, as a profile's black point is
 * detected from its darkest values (an absolute signal's, PQ's, is no light). */
const BLACK = 'equalText(blackPoint, "compensated") ? valuesBlack : 0';

export default defineOperator({
  id: "relative",
  order: 10,
  name: { standard: "relative to the adopted white" },
  short: "relative",
  definition:
    "Scales luminance so the adopted white goes to the adopted white (ICC's relative colorimetric intent, by luminance): an 80 cd/m² sRGB white becomes the working encoding's diffuse white. With black point compensation, the black goes to the black too.",
  performs: ["toneMapping"],
  exact: true,
  params: [
    {
      id: "blackPoint",
      is: "choice",
      name: { standard: "black point compensation" },
      definition: "What becomes of the black of the encoding converted from (its medium's; none for a scene) where the one converted to has another.",
      options: [
        {
          id: "compensated",
          name: { standard: "black to black (ISO 18619)" },
          definition:
            "The black goes to the black of the encoding converted to, the white to its white, the light between scaled in XYZ toward the white: an sRGB black (0.2 cd/m²) stays its code 0 on a medium of another black.",
          cite: ISO_18619,
        },
        {
          id: "none",
          name: { standard: "none" },
          definition: "The black is scaled with the white, as all else: where the two media's blacks differ, it is lifted or falls below the one converted to.",
          cite: [{ source: "icc", at: "media-relative colorimetric intent" }],
        },
      ],
      default: "compensated",
      cite: ISO_18619,
    },
  ],
  reads: {
    from: { sourceBlack: BLACK, sourceWhite: "adoptedWhiteLuminance" },
    to: { targetBlack: BLACK, targetWhite: "adoptedWhiteLuminance" },
  },
  steps: {
    toneMapping: {
      in: { colourModel: "xyz", black: "sourceBlack", white: "sourceWhite" },
      out: { colourModel: "xyz", black: "targetBlack", white: "targetWhite" },
      do: [],
      label:
        'Relative: adopted white ${sourceWhite} → ${targetWhite} cd/m²${equalText(blackPoint, "compensated") ? concat(", black ", format(sourceBlack, 4), " → ", format(targetBlack, 4)) : ""}',
    },
  },
  cite: [
    { source: "icc", at: "media-relative colorimetric intent" },
    { source: "bt2408", at: "HDR reference white" },
  ],
});
