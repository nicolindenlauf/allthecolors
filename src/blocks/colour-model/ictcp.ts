import type { Cite, Lock } from "../../science/encodings/types.ts";
import type { Row } from "../../science/chain/chain.ts";
import { defineColourModel, type ChannelDef } from "../define.ts";
import { opponents } from "./rules.ts";

/** BT.2100, table 7: BT.2020's RGB to LMS, each over 4096. */
export const RGB_TO_LMS: Row[] = [
  [1688, 2146, 262],
  [683, 2951, 462],
  [99, 309, 3688],
];
export const ICTCP_CHANNELS: ChannelDef[] = [
  { id: "i", name: "I", tex: "I", range: [0, 1] },
  { id: "ct", name: "Ct", tex: "C_T", range: [-0.5, 0.5], signed: true },
  { id: "cp", name: "Cp", tex: "C_P", range: [-0.5, 0.5], signed: true },
];
const CITE: Cite[] = [{ source: "bt2100" }];
export const onBt2020: Lock[] = [
  { field: "primaries", value: "bt2020", reason: "{colourModel=} is worked out from {primaries:bt2020}", cite: CITE },
  { field: "colourSpaceWhitePoint", value: "d65", reason: "{colourModel=} is defined for {colourSpaceWhitePoint:d65}", cite: CITE },
];

export default defineColourModel({
  id: "ictcp",
  order: 120,
  name: { standard: "ICtCp" },
  definition: "BT.2100's intensity and two chroma axes, worked out from BT.2020 primaries through PQ: absolute.",
  channels: ICTCP_CHANNELS,
  ...opponents("i", "ct", "cp"),
  coded: true,
  of: "rgb",
  chain: [
    { matrix: RGB_TO_LMS, over: 4096 },
    "transferFunction",
    {
      matrix: [
        [2048, 2048, 0],
        [6610, -13613, 7003],
        [17933, -17390, -543],
      ],
      over: 4096,
    },
  ],
  locks: [
    ...onBt2020,
    {
      field: "transferFunction",
      value: "pq",
      reason: "{colourModel:ictcp}'s matrix is PQ's: it needs {transferFunction:pq} (through {transferFunction:hlg} it is {colourModel:ictcp-hlg})",
      cite: [{ source: "bt2100", at: "table 7" }],
    },
  ],
  cite: [{ source: "bt2100", at: "table 7; table 9, its codes" }],
});
