import type { Cited } from "../../science/described.ts";
import { BT2020_LUMA_CHROMA } from "../colour-model/ycbcr-bt2020.ts";
import { defineOperator, fromPicture, toPicture } from "../define.ts";
import { HELD } from "../gamut-mapping/clip.ts";
import { luma } from "./bt2446a.ts";

const CITE: Cited = [{ source: "bt2446", at: "4.2, table 4" }];
/** The colour differences' scale: 1.075 Y′HDR / Y′, Y′HDR of 1000. */
const CHROMA = "x * (Y > 0 ? 1.075 * expanded(Y) / Y : 0)";

export default defineOperator({
  id: "bt2446a-inverse",
  order: 80,
  name: { standard: "BT.2446 method A, inverse" },
  short: "BT.2446 method A inverse",
  definition:
    "BT.2446's inverse tone mapping for graded content: BT.2020 luma of the SDR display's light expanded by a fixed exponent curve, the colour differences scaled with it, for an HDR display of the medium's white. An approximate inverse of method A, as the report has it; its peaks 100 and 1000 cd/m², here the two media's.",
  performs: ["toneMapping"],
  exact: false,
  requires: [
    fromPicture("Method A's inverse takes an SDR display's light: the encoding converted from needs a reference medium", CITE),
    toPicture("Method A's inverse gives an HDR display's light: the encoding converted to needs a reference medium", CITE),
  ],
  recommends: [
    {
      side: "from",
      field: "primaries",
      in: ["bt2020"],
      reason: "BT.2446's method A takes SDR in {primaries:bt2020}: BT.709's are to be converted first",
      cite: [{ source: "bt2446", at: "4.2" }],
    },
  ],
  reads: { from: { sdr: "mediumWhiteLuminance" }, to: { hdr: "mediumWhiteLuminance" } },
  // Table 4, over 1000: luma Y″ = 255 Y′ to the power of an exponent of two parabolas, meeting at 70.
  let: {
    exponent: { pieces: [{ upTo: 70, is: "1.8712e-5 * x^2 - 2.7334e-3 * x + 1.3141" }, { is: "2.8305e-6 * x^2 - 7.4622e-4 * x + 1.2528" }] },
    expanded: { from: 0, pieces: [{ is: "(255 * x)^exponent(255 * x) / 1000" }] },
  },
  steps: {
    toneMapping: {
      in: luma("sdr"),
      out: { ...luma("hdr"), colourModel: "rgb" },
      do: [
        { curves: [null, CHROMA, CHROMA], names: ["Y", null, null] },
        { curves: ["expanded(x)", null, null] },
        { undo: BT2020_LUMA_CHROMA },
        // Each channel clamped to 0 to 1000.
        HELD,
      ],
      label: "BT.2446 method A inverse, ${sdr} → ${hdr} cd/m²",
    },
  },
  cite: CITE,
});
