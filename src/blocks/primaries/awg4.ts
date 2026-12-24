import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "awg4",
  order: 92,
  name: { standard: "ARRI Wide Gamut 4 primaries" },
  short: "ARRI Wide Gamut 4",
  definition: "The primaries of ARRI's ALEXA 35, with LogC4.",
  red: [0.7347, 0.2653],
  green: [0.1424, 0.8576],
  blue: [0.0991, -0.0308],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["d65"],
      reason: "{primaries:awg4} are standardised with {colourSpaceWhitePoint:d65}",
      cite: [{ source: "arriLogC4", at: "4.2" }],
    },
  ],
  cite: [{ source: "arriLogC4", at: "4.2" }],
});
