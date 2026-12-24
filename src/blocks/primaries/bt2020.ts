import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "bt2020",
  order: 30,
  name: {
    standard: "BT.2020 primaries",
    aces: "Rec.2020",
    ocio: "Rec.2020",
    resolve: "Rec.2020",
  },
  short: "BT.2020",
  definition: "The UHDTV primaries, which BT.2100 shares.",
  red: [0.708, 0.292],
  green: [0.17, 0.797],
  blue: [0.131, 0.046],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["d65"],
      reason: "{primaries:bt2020} are standardised with {colourSpaceWhitePoint:d65}",
      cite: [{ source: "bt2020" }],
    },
  ],
  cite: [{ source: "bt2020" }, { source: "bt2100", at: "table 2" }, { source: "iccBt2020", at: "RGB primaries" }],
});
