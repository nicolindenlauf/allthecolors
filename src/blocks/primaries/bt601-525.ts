import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "bt601-525",
  order: 14,
  name: { standard: "BT.601 525-line primaries" },
  short: "BT.601 525",
  definition: "The primaries of 525-line SDTV (NTSC).",
  red: [0.63, 0.34],
  green: [0.31, 0.595],
  blue: [0.155, 0.07],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["d65"],
      reason: "{primaries:bt601-525} are standardised with {colourSpaceWhitePoint:d65}",
      cite: [{ source: "bt601", at: "2.6.1" }],
    },
  ],
  cite: [{ source: "bt601", at: "2.6.1, 2.6.2" }],
});
