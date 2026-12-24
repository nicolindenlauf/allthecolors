import type { Cited } from "../../science/described.ts";
import { defineColourModel } from "../define.ts";
import { constantLuminance, LUMA_CHROMA, lumaChromaRules, opponents } from "./rules.ts";

const CITE: Cited = [{ source: "h273", at: "table 4, value 13; equations 39–44, 66–75" }];

export default defineColourModel({
  id: "ycbcr-derived-cl",
  order: 205,
  name: { standard: "Y′CbCr (weights of its primaries, constant luminance)" },
  definition:
    "Constant luminance on any primaries and through any transfer function: the luminance of linear RGB as signal, and what B′ and R′ lie above it, scaled apart below and above 0 (H.273's chromaticity-derived constant luminance system).",
  channels: LUMA_CHROMA,
  ...opponents("y", "cb", "cr"),
  coded: true,
  of: "rgb",
  let: { nb: "signal(1 - kb)", pb: "1 - signal(kb)", nr: "signal(1 - kr)", pr: "1 - signal(kr)" },
  chain: constantLuminance("kr", "kg", "kb", "transferFunction"),
  ...lumaChromaRules([], CITE),
  cite: CITE,
});
