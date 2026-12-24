import type { Cited } from "../../science/described.ts";
import { defineColourModel } from "../define.ts";
import { LUMA_CHROMA, lumaChroma, lumaChromaRules, opponents } from "./rules.ts";

const CITE: Cited = [
  { source: "bt601", at: "2.5.1–2.5.3" },
  { source: "h273", at: "table 4, value 5: sYCC too, on sRGB's primaries" },
  { source: "iccSyccSpec", at: "sYCC's matrix" },
];

export default defineColourModel({
  id: "ycbcr-bt601",
  order: 160,
  name: { standard: "Y′CbCr (BT.601)" },
  definition:
    "SDTV's luma and colour differences, and sYCC's: BT.601's weights 0.299, 0.587 and 0.114, on the 525- and 625-line systems' R′G′B′ (not their primaries' luminances, which BT.601 doesn't use for luma) or sRGB's.",
  channels: LUMA_CHROMA,
  ...opponents("y", "cb", "cr"),
  coded: true,
  of: "rgb",
  chain: ["transferFunction", ...lumaChroma(0.299, 0.587, 0.114, 1.772, 1.402)],
  ...lumaChromaRules(["bt601-525", "bt601-625", "bt709"], CITE),
  cite: CITE,
});
