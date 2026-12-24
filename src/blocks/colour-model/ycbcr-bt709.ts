import type { Cited } from "../../science/described.ts";
import { defineColourModel } from "../define.ts";
import { LUMA_CHROMA, lumaChroma, lumaChromaRules, opponents } from "./rules.ts";

const CITE: Cited = [{ source: "bt709", at: "3.2–3.4" }];

export default defineColourModel({
  id: "ycbcr-bt709",
  order: 170,
  name: { standard: "Y′CbCr (BT.709)" },
  definition: "HDTV's luma and colour differences: BT.709's primaries' luminance weights, 0.2126, 0.7152 and 0.0722, on their R′G′B′.",
  channels: LUMA_CHROMA,
  ...opponents("y", "cb", "cr"),
  coded: true,
  of: "rgb",
  chain: ["transferFunction", ...lumaChroma(0.2126, 0.7152, 0.0722, 1.8556, 1.5748)],
  ...lumaChromaRules(["bt709"], CITE),
  cite: CITE,
});
