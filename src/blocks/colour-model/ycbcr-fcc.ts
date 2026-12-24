import type { Cited } from "../../science/described.ts";
import { defineColourModel } from "../define.ts";
import { LUMA_CHROMA, lumaChroma, lumaChromaRules, opponents } from "./rules.ts";

const CITE: Cited = [{ source: "h273", at: "table 4, value 4 (United States 47 CFR 73.682 (a) (20)); equations 45–47" }];

export default defineColourModel({
  id: "ycbcr-fcc",
  order: 190,
  name: { standard: "Y′CbCr (FCC)" },
  definition: "Luma and colour differences with the FCC's weights for NTSC colour television: 0.30, 0.59 and 0.11.",
  channels: LUMA_CHROMA,
  ...opponents("y", "cb", "cr"),
  coded: true,
  of: "rgb",
  chain: ["transferFunction", ...lumaChroma(0.3, 0.59, 0.11, 1.78, 1.4)],
  ...lumaChromaRules(["bt470m"], CITE),
  cite: CITE,
});
