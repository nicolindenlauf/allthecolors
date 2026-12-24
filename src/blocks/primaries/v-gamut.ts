import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "v-gamut",
  order: 130,
  name: { standard: "V-Gamut primaries" },
  short: "V-Gamut",
  definition: "Panasonic's camera primaries, with V-Log.",
  red: [0.73, 0.28],
  green: [0.165, 0.84],
  blue: [0.1, -0.03],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["d65"],
      reason: "{primaries:v-gamut} are standardised with {colourSpaceWhitePoint:d65}",
      cite: [
        { source: "panasonicVlog", at: "4.1" },
        { source: "st2115", at: "7.1.3, Camera Gamut V" },
      ],
    },
  ],
  cite: [
    { source: "panasonicVlog", at: "4.1" },
    { source: "st2115", at: "7.1.3, Camera Gamut V" },
  ],
});
