import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "generic-film",
  order: 150,
  name: { standard: "generic film primaries" },
  short: "generic film",
  definition: "Film's colour filters under illuminant C: Wratten 25, 58 and 47.",
  red: [0.681, 0.319],
  green: [0.243, 0.692],
  blue: [0.145, 0.049],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["c"],
      reason: "{primaries:generic-film} are the filters' under {colourSpaceWhitePoint:c}",
      cite: [{ source: "h273", at: "table 2, value 8" }],
    },
  ],
  cite: [{ source: "h273", at: "table 2, value 8" }],
});
