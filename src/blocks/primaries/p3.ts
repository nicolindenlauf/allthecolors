import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "p3",
  order: 20,
  name: { standard: "P3 primaries", aces: "P3", resolve: "P3" },
  short: "P3",
  definition: "The D-Cinema reference projector's primaries: with the DCI white as DCI P3, with D65 as Display P3 and P3-D65.",
  red: [0.68, 0.32],
  green: [0.265, 0.69],
  blue: [0.15, 0.06],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["dci", "d65"],
      reason: "{primaries:p3} are standardised with {colourSpaceWhitePoint:dci} or {colourSpaceWhitePoint:d65}",
      cite: [{ source: "iccDciP3", at: "white point chromaticity" }],
    },
  ],
  cite: [
    { source: "rp431", secondHand: true },
    { source: "iccDisplayP3", at: "RGB primaries" },
  ],
});
