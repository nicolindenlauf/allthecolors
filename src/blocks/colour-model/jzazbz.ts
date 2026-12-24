import type { Element } from "../../science/chain/chain.ts";
import { defineColourModel } from "../define.ts";
import { ownSpace } from "./rules.ts";

export const JZAZBZ: Element[] = [
  // X′ = bX − (b − 1)Z, Y′ = gY − (g − 1)X, with b = 1.15 and g = 0.66.
  {
    matrix: [
      [1.15, 0, -0.15],
      [0.34, 0.66, 0],
      [0, 0, 1],
    ],
  },
  {
    matrix: [
      [0.41478972, 0.579999, 0.014648],
      [-0.20151, 1.120649, 0.0531008],
      [-0.0166008, 0.2648, 0.6684799],
    ],
  },
  // PQ's curve with a power of its own (p); like PQ's it goes from 0 to 10 000 cd/m².
  {
    curve: {
      let: { n: "2610 / 2^14", p: "1.7 * 2523 / 2^5", c1: "3424 / 2^12", c2: "2413 / 2^7", c3: "2392 / 2^7" },
      from: 0,
      to: 10000,
      pieces: [{ is: "((c1 + c2 * (x / 10000)^n) / (1 + c3 * (x / 10000)^n))^p" }],
    },
  },
  {
    matrix: [
      [0.5, 0.5, 0],
      [3.524, -4.066708, 0.542708],
      [0.199076, 1.096799, -1.295875],
    ],
  },
  // Jz of Iz, the mean of two signals from 0 to 1.
  { curves: [{ let: { d: -0.56, d0: 1.6295499532821566e-11 }, from: 0, to: 1, pieces: [{ is: "(1 + d) * x / (1 + d * x) - d0" }] }, null, null] },
];

export default defineColourModel({
  id: "jzazbz",
  order: 130,
  name: { standard: "Jzazbz" },
  definition: "Safdar et al.'s perceptually uniform colour space for HDR and wide gamut: absolute, from luminance in cd/m².",
  channels: [
    { id: "jz", name: "Jz", tex: "J_z", range: [0, 1] },
    { id: "az", name: "az", tex: "a_z", range: [-0.25, 0.25], signed: true },
    { id: "bz", name: "bz", tex: "b_z", range: [-0.25, 0.25], signed: true },
  ],
  polar: "jzczhz",
  absolute: true,
  of: "xyz",
  chain: JZAZBZ,
  ...ownSpace("d65", [{ source: "jzazbz", secondHand: true }]),
  cite: [{ source: "jzazbz", secondHand: true }],
});
