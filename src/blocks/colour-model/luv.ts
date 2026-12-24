import type { Element } from "../../science/chain/chain.ts";
import { defineColourModel } from "../define.ts";
import { CIE_L, CIE_LIGHTNESS, CIE_UV, ownSpace } from "./rules.ts";

/** L* of Y, u* = 13 L* (u′ − u′n), v* = 13 L* (v′ − v′n). */
export const CIELUV: Element[] = [CIE_UV, { curves: [CIE_LIGHTNESS, null, null] }, { curves: [null, "13 * L * x", "13 * L * x"], names: ["L", null, null] }];

export default defineColourModel({
  id: "luv",
  order: 80,
  name: { standard: "CIELUV" },
  definition: "CIE 1976 L*u*v*: lightness and the chromaticity diagram's u′v′ around the white, relative to a white of the user's choice.",
  channels: [CIE_L, { id: "u", name: "u", range: [-215, 215], signed: true }, { id: "v", name: "v", range: [-215, 215], signed: true }],
  polar: "lchuv",
  of: "xyz",
  chain: CIELUV,
  ...ownSpace(null, [{ source: "cie15", secondHand: true }]),
  cite: [{ source: "cie15", secondHand: true }],
});
