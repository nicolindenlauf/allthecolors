import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "apple-wide-gamut",
  order: 140,
  name: { standard: "Apple Wide Gamut primaries" },
  short: "Apple Wide Gamut",
  definition: "The primaries of Apple's iPhone cameras with Apple Log 2.",
  red: [0.725, 0.301],
  green: [0.221, 0.814],
  blue: [0.068, -0.076],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["d65"],
      reason: "{primaries:apple-wide-gamut} are standardised with {colourSpaceWhitePoint:d65}",
      cite: [{ source: "appleLog2", at: "Apple Wide Gamut" }],
    },
  ],
  cite: [{ source: "appleLog2", at: "Apple Wide Gamut" }],
});
