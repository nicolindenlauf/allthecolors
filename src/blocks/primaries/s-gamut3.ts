import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "s-gamut3",
  order: 100,
  name: { standard: "S-Gamut3 primaries" },
  short: "S-Gamut3",
  definition: "Sony's widest camera primaries, with S-Log3.",
  red: [0.73, 0.28],
  green: [0.14, 0.855],
  blue: [0.1, -0.05],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["d65"],
      reason: "{primaries:s-gamut3} are standardised with {colourSpaceWhitePoint:d65}",
      cite: [
        { source: "sonySlog3", at: "S-Gamut3 chromaticities" },
        { source: "st2115", at: "7.1.1, Camera Gamut S3" },
      ],
    },
  ],
  cite: [
    { source: "sonySlog3", at: "S-Gamut3 chromaticities" },
    { source: "st2115", at: "7.1.1, Camera Gamut S3" },
  ],
});
