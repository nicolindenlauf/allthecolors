import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "ap1",
  order: 50,
  name: { standard: "ACES AP1 primaries", aces: "AP1" },
  short: "AP1",
  definition: "ACEScg's and ACEScct's primaries, a little beyond BT.2020.",
  red: [0.713, 0.293],
  green: [0.165, 0.83],
  blue: [0.128, 0.044],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["aces"],
      reason: "{primaries:ap1} are standardised with the {colourSpaceWhitePoint:aces}",
      cite: [{ source: "acescg" }],
    },
  ],
  cite: [{ source: "acescg" }],
});
