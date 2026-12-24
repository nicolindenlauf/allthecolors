import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "bt470m",
  order: 16,
  name: { standard: "BT.470 System M primaries" },
  short: "BT.470 M",
  definition: "The primaries colour television began with (NTSC, 1953); eciRGB's too, on a white of its own.",
  red: [0.67, 0.33],
  green: [0.21, 0.71],
  blue: [0.14, 0.08],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["c", "d50"],
      reason: "{primaries:bt470m} are standardised with {colourSpaceWhitePoint:c} (System M) or {colourSpaceWhitePoint:d50} (eciRGB)",
      cite: [
        { source: "h273", at: "table 2, value 4" },
        { source: "iccEciRgb", at: "RGB primaries, white point chromaticity" },
      ],
    },
  ],
  cite: [
    { source: "h273", at: "table 2, value 4" },
    { source: "iccEciRgb", at: "RGB primaries" },
  ],
});
