import type { Cited } from "../../science/described.ts";
import { defineColourModel } from "../define.ts";
import { LUMA_CHROMA, lumaChroma, lumaChromaRules, opponents } from "./rules.ts";

const CITE: Cited = [
  { source: "h273", at: "table 4, value 7; equations 45–47" },
  { source: "st240", at: "5" },
];

export default defineColourModel({
  id: "ycbcr-st240",
  order: 195,
  name: { standard: "Y′CbCr (SMPTE ST 240)" },
  definition: "The luma and colour differences of 1125-line HDTV before BT.709: weights 0.212, 0.701 and 0.087.",
  channels: LUMA_CHROMA,
  ...opponents("y", "cb", "cr"),
  coded: true,
  of: "rgb",
  chain: ["transferFunction", ...lumaChroma(0.212, 0.701, 0.087, 1.826, 1.576)],
  ...lumaChromaRules(["bt601-525"], CITE),
  cite: CITE,
});
