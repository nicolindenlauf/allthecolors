import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "dwg",
  order: 60,
  name: {
    standard: "DaVinci Wide Gamut primaries",
    resolve: "DaVinci Wide Gamut",
  },
  short: "DaVinci Wide Gamut",
  definition: "DaVinci Resolve's working primaries (all three outside the spectrum locus).",
  red: [0.8, 0.313],
  green: [0.1682, 0.9877],
  blue: [0.079, -0.1155],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["d65"],
      reason: "{primaries:dwg} are standardised with {colourSpaceWhitePoint:d65}",
      cite: [{ source: "dwg" }],
    },
  ],
  cite: [{ source: "dwg" }],
});
