import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "awg3",
  order: 90,
  name: { standard: "ARRI Wide Gamut 3 primaries" },
  short: "ARRI Wide Gamut 3",
  definition: "The primaries of ARRI's ALEXA cameras up to the ALEXA 35, with LogC3.",
  red: [0.684, 0.313],
  green: [0.221, 0.848],
  blue: [0.0861, -0.102],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["d65"],
      reason: "{primaries:awg3} are standardised with {colourSpaceWhitePoint:d65}",
      cite: [{ source: "arriLogC3", at: "appendix: ARRI Wide Gamut" }],
    },
  ],
  cite: [{ source: "arriLogC3", at: "appendix: ARRI Wide Gamut" }],
});
