import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "ap0",
  order: 40,
  name: { standard: "ACES AP0 primaries", aces: "AP0" },
  short: "AP0",
  definition: "ACES2065-1's primaries, enclosing the whole spectrum locus (green and blue lie outside it).",
  red: [0.7347, 0.2653],
  green: [0, 1],
  blue: [0.0001, -0.077],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["aces"],
      reason: "{primaries:ap0} are standardised with the {colourSpaceWhitePoint:aces}",
      cite: [{ source: "aces2065" }],
    },
  ],
  cite: [{ source: "aces2065" }],
});
