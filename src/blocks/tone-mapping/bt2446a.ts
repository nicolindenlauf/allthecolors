import type { Cited } from "../../science/described.ts";
import type { Space } from "../../science/chain/space.ts";
import { defineOperator, fromPicture, toPicture } from "../define.ts";

/** What method A works in: BT.2020's luma and colour differences of a display's light through a gamma of
 * 2.4, 1 the display's peak. */
export const luma = (peak: string): Space => ({
  colourModel: "ycbcr-bt2020",
  primaries: "bt2020",
  colourSpaceWhitePoint: "d65",
  colourSpaceAdaptation: "bradford",
  transferFunction: "gamma24",
  white: peak,
});
/** A colour of no luma, of which the report says nothing, has none of the colour differences either: black. */
const CHROMA = "x * (Y > 0 ? tone(Y) / (1.1 * Y) : 0)";

const CITE: Cited = [{ source: "bt2446", at: "4.1, tables 2–3" }];

export default defineOperator({
  id: "bt2446a",
  order: 70,
  name: { standard: "BT.2446 method A" },
  definition:
    "BT.2446's tone mapping for graded content: BT.2020 luma of the HDR display's light through a fixed curve (a log, a knee, back), the colour differences scaled to keep saturation as seen, for an SDR display of the medium's white. The report's peaks are 1000 and 100 cd/m²; here the two media's.",
  performs: ["toneMapping"],
  exact: false,
  requires: [
    fromPicture("Method A takes an HDR display's light: the encoding converted from needs a reference medium", CITE),
    toPicture("Method A gives an SDR display's light: the encoding converted to needs a reference medium", CITE),
  ],
  recommends: [
    {
      side: "from",
      field: "primaries",
      in: ["bt2020"],
      reason: "BT.2446's method A takes BT.2100's colorimetry, {primaries:bt2020}",
      cite: [{ source: "bt2446", at: "4.1" }],
    },
  ],
  reads: { from: { hdr: "mediumWhiteLuminance" }, to: { sdr: "mediumWhiteLuminance" } },
  // Table 2: into a perceptual domain (step 1), a knee (step 2), back (step 3).
  let: {
    rhoHdr: "1 + 32 * (hdr / 10000)^(1 / 2.4)",
    rhoSdr: "1 + 32 * (sdr / 10000)^(1 / 2.4)",
    knee: { pieces: [{ upTo: 0.7399, is: "1.077 * x" }, { below: 0.9909, is: "-1.151 * x^2 + 2.7811 * x - 0.6302" }, { is: "0.5 * x + 0.5" }] },
    tone: { from: 0, pieces: [{ is: "(rhoSdr^knee(log(1 + (rhoHdr - 1) * x) / log(rhoHdr)) - 1) / (rhoSdr - 1)" }] },
  },
  steps: {
    toneMapping: {
      in: luma("hdr"),
      out: luma("sdr"),
      // Table 3: the colour differences scaled by Y′SDR / (1.1 Y′), the luma lowered by a red's.
      do: [
        { curves: [null, CHROMA, CHROMA], names: ["Y", null, null] },
        { curves: ["tone(x)", null, null] },
        { curves: ["x - max(0.1 * Cr, 0)", null, null], names: [null, null, "Cr"] },
      ],
      label: "BT.2446 method A, ${hdr} → ${sdr} cd/m²",
    },
  },
  cite: CITE,
});
