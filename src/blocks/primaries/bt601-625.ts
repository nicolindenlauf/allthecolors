import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "bt601-625",
  order: 12,
  name: { standard: "BT.601 625-line primaries" },
  short: "BT.601 625",
  definition: "The primaries of 625-line SDTV (PAL and SECAM), as EBU Tech 3213 set them for studio monitors: BT.709's but for green.",
  red: [0.64, 0.33],
  green: [0.29, 0.6],
  blue: [0.15, 0.06],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["d65"],
      reason: "{primaries:bt601-625} are standardised with {colourSpaceWhitePoint:d65}",
      cite: [{ source: "bt601", at: "2.6.1" }],
    },
  ],
  cite: [{ source: "bt601", at: "2.6.1, 2.6.2" }, { source: "ebu3213" }],
});
