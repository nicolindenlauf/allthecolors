import type { Cited } from "../../science/described.ts";
import { defineColourModel } from "../define.ts";
import { opponents } from "./rules.ts";

const CITE: Cited = [
  { source: "h273", at: "table 4, value 11; equations 76–78" },
  { source: "st2085", at: "4" },
];

export default defineColourModel({
  id: "st2085",
  order: 215,
  name: { standard: "Y′D′zD′x (SMPTE ST 2085)" },
  definition:
    "Colour differences for HDR on CIE XYZ through a transfer function: Y′, and what Z′ and X′ lie above it, scaled so that greys of D65 have next to none.",
  channels: [
    { id: "y", name: "Y′", tex: "Y'", range: [0, 1] },
    { id: "dz", name: "D′z", tex: "D'_Z", range: [-0.5, 0.5], signed: true },
    { id: "dx", name: "D′x", tex: "D'_X", range: [-0.5, 0.5], signed: true },
  ],
  ...opponents("y", "dz", "dx"),
  coded: true,
  of: "xyz",
  chain: [
    "transferFunction",
    {
      matrix: [
        [0, 1, 0],
        [0, "-1 / 2", "0.986566 / 2"],
        ["1 / 2", "-0.991902 / 2", 0],
      ],
    },
  ],
  locks: [{ field: "primaries", value: "none", reason: "{colourModel=} is worked out from CIE XYZ, not from RGB primaries", cite: CITE }],
  requires: [{ field: "transferFunction", notIn: ["none"], reason: "{colourModel=} is worked out from X′Y′Z′: it needs a {transferFunction}", cite: CITE }],
  recommends: [
    {
      field: "transferFunction",
      in: ["pq"],
      reason: "{colourModel=} was made for {transferFunction:pq}",
      cite: [{ source: "st2085", at: "4: c1 and c2 are optimized with the inverse EOTF of ST 2084, at 500 cd/m²" }],
    },
  ],
  cite: CITE,
});
