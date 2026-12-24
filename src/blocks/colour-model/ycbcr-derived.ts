import type { Cited } from "../../science/described.ts";
import { defineColourModel } from "../define.ts";
import { LUMA_CHROMA, lumaChroma, lumaChromaRules, opponents } from "./rules.ts";

const CITE: Cited = [{ source: "h273", at: "table 4, value 12; equations 39–47" }];

export default defineColourModel({
  id: "ycbcr-derived",
  order: 200,
  name: { standard: "Y′CbCr (weights of its primaries)" },
  definition:
    "Luma and colour differences on any primaries, with the luminances those have on its white as weights (H.273's chromaticity-derived non-constant luminance system).",
  channels: LUMA_CHROMA,
  ...opponents("y", "cb", "cr"),
  coded: true,
  of: "rgb",
  chain: ["transferFunction", ...lumaChroma("kr", "kg", "kb", "2 * (1 - kb)", "2 * (1 - kr)")],
  ...lumaChromaRules([], CITE),
  cite: CITE,
});
