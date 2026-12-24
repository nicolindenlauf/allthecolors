import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "romm",
  order: 80,
  name: { standard: "ROMM RGB primaries", resolve: "ProPhoto RGB" },
  short: "ROMM RGB",
  definition: "The primaries of ROMM RGB (ProPhoto RGB) and RIMM RGB.",
  red: [0.7347, 0.2653],
  green: [0.1596, 0.8404],
  blue: [0.0366, 0.0001],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["d50"],
      reason: "{primaries:romm} are standardised with {colourSpaceWhitePoint:d50}",
      cite: [{ source: "iso22028_2", secondHand: true }],
    },
  ],
  cite: [
    { source: "iso22028_2", secondHand: true },
    { source: "iccRimmRgb", at: "RGB primaries" },
  ],
});
