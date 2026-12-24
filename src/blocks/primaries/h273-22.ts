import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "h273-22",
  order: 18,
  name: { standard: "H.273 primaries 22" },
  short: "H.273 22",
  definition: "The primaries ITU-T H.273 lists without naming who specified them.",
  red: [0.63, 0.34],
  green: [0.295, 0.605],
  blue: [0.155, 0.077],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["d65"],
      reason: "{primaries:h273-22} are listed with {colourSpaceWhitePoint:d65}",
      cite: [{ source: "h273", at: "table 2, value 22" }],
    },
  ],
  cite: [{ source: "h273", at: "table 2, value 22: no corresponding industry specification identified" }],
});
