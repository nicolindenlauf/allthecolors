import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "cinema-gamut",
  order: 120,
  name: { standard: "Cinema Gamut primaries" },
  short: "Cinema Gamut",
  definition: "Canon's camera primaries, with Canon Log 2 and 3.",
  red: [0.74, 0.27],
  green: [0.17, 1.14],
  blue: [0.08, -0.1],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["d65"],
      reason: "{primaries:cinema-gamut} are standardised with {colourSpaceWhitePoint:d65}",
      cite: [{ source: "st2115", at: "7.1.4, Camera Gamut C" }],
    },
  ],
  cite: [{ source: "st2115", at: "7.1.4, Camera Gamut C" }],
});
