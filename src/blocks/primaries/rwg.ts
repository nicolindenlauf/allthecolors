import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "rwg",
  order: 110,
  name: { standard: "REDWideGamutRGB primaries" },
  short: "REDWideGamutRGB",
  definition: "RED's camera primaries, with Log3G10.",
  red: [0.780308, 0.304253],
  green: [0.121595, 1.493994],
  blue: [0.095612, -0.084589],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["d65"],
      reason: "{primaries:rwg} are standardised with {colourSpaceWhitePoint:d65}",
      cite: [{ source: "redLog3g10", at: "REDWideGamutRGB" }],
    },
  ],
  cite: [{ source: "redLog3g10", at: "REDWideGamutRGB" }],
});
