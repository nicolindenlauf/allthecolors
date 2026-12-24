import type { Cited } from "../../science/described.ts";
import { defineColourModel } from "../define.ts";
import { LUMA_CHROMA, lumaChroma, lumaChromaRules, opponents } from "./rules.ts";

const CITE: Cited = [
  { source: "bt2020", at: "tables 4–5" },
  { source: "bt2100", at: "tables 6 and 9" },
];

/** Of its non-linear R′G′B′. */
export const BT2020_LUMA_CHROMA = lumaChroma(0.2627, 0.678, 0.0593, 1.8814, 1.4746);

export default defineColourModel({
  id: "ycbcr-bt2020",
  order: 180,
  name: { standard: "Y′CbCr (BT.2020)" },
  definition:
    "UHDTV's and HDR's luma and colour differences (non-constant luminance): BT.2020's primaries' luminance weights, 0.2627, 0.6780 and 0.0593, on their R′G′B′ through any curve, BT.2100's PQ and HLG too.",
  channels: LUMA_CHROMA,
  ...opponents("y", "cb", "cr"),
  coded: true,
  of: "rgb",
  chain: ["transferFunction", ...BT2020_LUMA_CHROMA],
  ...lumaChromaRules(["bt2020"], CITE),
  cite: CITE,
});
