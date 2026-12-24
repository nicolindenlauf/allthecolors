import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "bt709",
  order: 10,
  name: {
    standard: "BT.709 primaries",
    aces: "Rec.709",
    ocio: "Rec.709",
    resolve: "Rec.709",
  },
  short: "BT.709",
  definition: "The HDTV primaries, which sRGB shares.",
  red: [0.64, 0.33],
  green: [0.3, 0.6],
  blue: [0.15, 0.06],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["d65"],
      reason: "{primaries:bt709} are standardised with {colourSpaceWhitePoint:d65}",
      cite: [{ source: "bt709" }],
    },
  ],
  cite: [{ source: "bt709" }, { source: "iccSrgb", at: "RGB primaries" }],
});
