import { defineColourModel } from "../define.ts";
import { opponents } from "./rules.ts";
import { ICTCP_CHANNELS, onBt2020, RGB_TO_LMS } from "./ictcp.ts";

export default defineColourModel({
  id: "ictcp-hlg",
  order: 122,
  name: { standard: "ICtCp (HLG)" },
  definition: "BT.2100's intensity and two chroma axes, worked out from BT.2020 primaries through HLG, on the scene's light: axes of its own, not PQ's.",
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
        [3625, -7465, 3840],
        [9500, -9212, -288],
      ],
      over: 4096,
    },
  ],
  locks: [
    ...onBt2020,
    {
      field: "transferFunction",
      value: "hlg",
      reason: "{colourModel:ictcp-hlg}'s matrix is HLG's: it needs {transferFunction:hlg} (through {transferFunction:pq} it is {colourModel:ictcp})",
      cite: [{ source: "bt2100", at: "table 7" }],
    },
  ],
  cite: [{ source: "bt2100", at: "table 7; table 9, its codes" }],
});
