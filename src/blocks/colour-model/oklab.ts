import type { Element } from "../../science/chain/chain.ts";
import { defineColourModel } from "../define.ts";
import { OK_L, ownSpace } from "./rules.ts";

/** CSS Color 4's matrices: Ottosson's, recalculated so that D65 is exactly neutral. */
export const OKLAB: Element[] = [
  {
    matrix: [
      [0.819022437996703, 0.3619062600528904, -0.1288737815209879],
      [0.0329836539323885, 0.9292868615863434, 0.0361446663506424],
      [0.0481771893596242, 0.2642395317527308, 0.6335478284694309],
    ],
  },
  { curve: "cbrt(x)" },
  {
    matrix: [
      [0.210454268309314, 0.7936177747023054, -0.0040720430116193],
      [1.9779985324311684, -2.42859224204858, 0.450593709617411],
      [0.0259040424655478, 0.7827717124575296, -0.8086757549230774],
    ],
  },
];

export default defineColourModel({
  id: "oklab",
  order: 100,
  name: { standard: "OKLab" },
  definition: "Ottosson's perceptual colour space: lightness and two opponent axes, fitted to D65 relative colours.",
  channels: [OK_L, { id: "a", name: "a", range: [-0.5, 0.5], signed: true }, { id: "b", name: "b", range: [-0.5, 0.5], signed: true }],
  polar: "oklch",
  of: "xyz",
  chain: OKLAB,
  ...ownSpace("d65", [{ source: "oklab" }]),
  cite: [{ source: "oklab" }, { source: "css4", at: "19, sample code: XYZ_to_OKLab, the recalculated matrices" }],
});
