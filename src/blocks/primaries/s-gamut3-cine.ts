import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "s-gamut3-cine",
  order: 102,
  name: { standard: "S-Gamut3.Cine primaries" },
  short: "S-Gamut3.Cine",
  definition: "Sony's camera primaries, narrower than S-Gamut3, for grading towards DCI P3, with S-Log3.",
  red: [0.766, 0.275],
  green: [0.225, 0.8],
  blue: [0.089, -0.087],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["d65"],
      reason: "{primaries:s-gamut3-cine} are standardised with {colourSpaceWhitePoint:d65}",
      cite: [
        { source: "sonySlog3", at: "S-Gamut3.Cine chromaticities" },
        { source: "st2115", at: "7.1.2, Camera Gamut SC" },
      ],
    },
  ],
  cite: [
    { source: "sonySlog3", at: "S-Gamut3.Cine chromaticities" },
    { source: "st2115", at: "7.1.2, Camera Gamut SC" },
  ],
});
