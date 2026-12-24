import type { Cited } from "../../science/described.ts";
import { defineColourModel } from "../define.ts";
import { lumaChromaRules, opponents } from "./rules.ts";

const CITE: Cited = [{ source: "h273", at: "table 4, value 8; equations 51–57" }];

export default defineColourModel({
  id: "ycgco",
  order: 210,
  name: { standard: "YCgCo" },
  definition: "Luma, green against magenta and orange against blue: a transform of R′G′B′ made of quarters and halves, for coding screen content.",
  channels: [
    { id: "y", name: "Y", range: [0, 1] },
    { id: "cg", name: "Cg", tex: "C_g", range: [-0.5, 0.5], signed: true },
    { id: "co", name: "Co", tex: "C_o", range: [-0.5, 0.5], signed: true },
  ],
  ...opponents("y", "cg", "co"),
  coded: true,
  of: "rgb",
  chain: [
    "transferFunction",
    {
      matrix: [
        [0.25, 0.5, 0.25],
        [-0.25, 0.5, -0.25],
        [0.5, 0, -0.5],
      ],
    },
  ],
  ...lumaChromaRules([], CITE),
  cite: CITE,
});
