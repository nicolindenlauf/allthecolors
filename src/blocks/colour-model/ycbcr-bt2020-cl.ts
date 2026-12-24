import type { Element } from "../../science/chain/chain.ts";
import type { Cited } from "../../science/described.ts";
import { defineColourModel } from "../define.ts";
import { BT2020_OETF } from "../transfer-function/bt2020-oetf.ts";
import { constantLuminance, LUMA_CHROMA, lumaChromaRules, opponents } from "./rules.ts";

const CITE: Cited = [{ source: "bt2020", at: "table 4: constant luminance Y′C, C′BC, C′RC" }];
const OETF: Element = { curve: BT2020_OETF };

export default defineColourModel({
  id: "ycbcr-bt2020-cl",
  order: 185,
  name: { standard: "Y′CbCr (BT.2020, constant luminance)" },
  definition:
    "BT.2020's constant luminance luma and colour differences: Y′C is the luminance of linear RGB through its OETF, so that chroma carries none, and C′BC and C′RC are what B′ and R′ lie above it, scaled apart below and above 0. Its R′G′B′ are the OETF's, whatever display shows them.",
  channels: LUMA_CHROMA,
  ...opponents("y", "cb", "cr"),
  coded: true,
  of: "rgb",
  let: { oetf: BT2020_OETF, nb: "oetf(1 - 0.0593)", pb: "1 - oetf(0.0593)", nr: "oetf(1 - 0.2627)", pr: "1 - oetf(0.2627)" },
  chain: ["transferFunction", { undo: [OETF] }, ...constantLuminance(0.2627, 0.678, 0.0593, OETF)],
  ...lumaChromaRules(["bt2020"], CITE),
  cite: CITE,
});
