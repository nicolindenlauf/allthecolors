import { defineColourModel } from "../define.ts";
import { onRgbSpace, opponents } from "./rules.ts";

export default defineColourModel({
  id: "ipt-c2",
  order: 124,
  name: { standard: "IPT-PQ-C2" },
  definition: "Intensity and two chroma axes developed at SMPTE for PQ: IPT's on LMS with less crosstalk than ICtCp's.",
  channels: [
    { id: "i", name: "I", range: [0, 1] },
    { id: "p", name: "P", range: [-0.5, 0.5], signed: true },
    { id: "t", name: "T", range: [-0.5, 0.5], signed: true },
  ],
  ...opponents("i", "p", "t"),
  coded: true,
  of: "rgb",
  chain: [
    {
      matrix: [
        [1747, 2169, 180],
        [673, 3029, 394],
        [50, 207, 3839],
      ],
      over: 4096,
    },
    "transferFunction",
    {
      matrix: [
        [1638, 1638, 820],
        [18248, -19870, 1622],
        [3300, 1463, -4763],
      ],
      over: 4096,
    },
  ],
  requires: onRgbSpace,
  recommends: [
    {
      field: "transferFunction",
      in: ["pq"],
      reason: "{colourModel:ipt-c2} was developed for {transferFunction:pq}",
      cite: [{ source: "h273", at: "table 4, value 15: developed in SMPTE as IPT-PQ-C2" }],
    },
    {
      field: "primaries",
      in: ["bt2020"],
      reason: "{colourModel:ipt-c2}'s matrix takes {primaries:bt2020}",
      cite: [{ source: "h273", at: "equations 17–19", verify: "That IPT-PQ-C2's RGB is BT.2020's: H.273 names no primaries for it." }],
    },
  ],
  cite: [{ source: "h273", at: "table 4, value 15; equations 17–22, 85–87" }],
});
