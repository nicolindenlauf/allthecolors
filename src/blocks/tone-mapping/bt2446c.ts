import type { Element } from "../../science/chain/chain.ts";
import type { Cited } from "../../science/described.ts";
import { defineOperator, fromPicture, toPicture } from "../define.ts";

const CITE: Cited = [{ source: "bt2446", at: "6.1: eqs. 2–14 (the optional 6.1.8 left out, so its inverse is exact)" }];

/** Eq. 2, desaturating by α. */
const CROSSTALK: Element = {
  matrix: [
    ["1 - 2 * crosstalk", "crosstalk", "crosstalk"],
    ["crosstalk", "1 - 2 * crosstalk", "crosstalk"],
    ["crosstalk", "crosstalk", "1 - 2 * crosstalk"],
  ],
};
/** Eqs. 4, 11 and 12: XYZ as Y and the chromaticity x, y, which stays. */
const YXY: Element = {
  ratio: [
    [1, 0, 0],
    [0, 1, 0],
  ],
  over: [1, 1, 1],
  keep: [0, 1, 0],
};

export default defineOperator({
  id: "bt2446c",
  order: 90,
  name: { standard: "BT.2446 method C" },
  definition:
    "BT.2446's tone mapping for live broadcast: the HDR display's luminance, in cd/m², linear (×0.838) up to a knee at SDR 80 %, a log above it, its chromaticity kept, through a crosstalk matrix that desaturates first. HDR reference white goes to SDR 96 %.",
  performs: ["toneMapping"],
  exact: false,
  inverse: {
    name: { standard: "BT.2446 method C, inverse" },
    short: "BT.2446 method C inverse",
    order: 100,
    definition:
      "BT.2446's method C undone, its mathematical inverse (6.2): an SDR display's luminance back up its log and line to an HDR display's, as far as that one's peak, its chromaticity kept.",
    label: "BT.2446 method C inverse, α ${crosstalk}",
  },
  requires: [
    fromPicture("Method C goes between an HDR display's light and an SDR one's: both encodings need a reference medium", CITE),
    toPicture("Method C goes between an HDR display's light and an SDR one's: both encodings need a reference medium", CITE),
  ],
  recommends: [
    {
      side: "from",
      field: "transferFunction",
      in: ["hlg"],
      reason: "BT.2446's method C is made for {transferFunction:hlg}'s display light (on PQ, the report says, similar might be possible)",
      cite: [{ source: "bt2446", at: "6.1, 6.1.1" }],
    },
  ],
  params: [
    {
      id: "crosstalk",
      name: { standard: "crosstalk α" },
      definition:
        "How far BT.2446's method C desaturates before its luminance curve and saturates back after, so clipped highlights keep their hue: 0 (none) to 0.33. The report gives no value: 0 unless chosen.",
      is: "number",
      default: 0,
      min: 0,
      max: 0.33,
      cite: [{ source: "bt2446", at: "6.1.2" }],
    },
  ],
  // Eqs. 5 to 8 and 10: HLG 50 % to SDR 70 %, the knee at SDR 80 %, HDR reference white to SDR 96 %, up to
  // the HDR display's peak. Eq. 6 prints the knee rounded, as 58.5 cd/m²; eq. 10's numbers are those of
  // SDR 80 % on 100 cd/m² unrounded, k2 = 15.09968 and k4 = 78.99439 among them, and with it alone meet.
  reads: { from: { hdr: "mediumWhiteLuminance" } },
  let: {
    k1: 0.83802,
    k3: 0.74204,
    knee: "100 * 0.8^2.4 / k1",
    k2: "k1 * (1 - k3) * knee",
    k4: "k1 * knee - k2 * log(1 - k3)",
    tone: { from: 0, to: "hdr", pieces: [{ below: "knee", is: "k1 * x" }, { is: "k2 * log(x / knee - k3) + k4" }] },
  },
  steps: {
    toneMapping: {
      in: { colourModel: "rgb", primaries: "bt2020", colourSpaceWhitePoint: "d65", colourSpaceAdaptation: "bradford" },
      do: [
        CROSSTALK,
        // Eq. 3, as printed.
        {
          matrix: [
            [0.637, 0.1446, 0.1689],
            [0.2627, 0.678, 0.0593],
            [0, 0.0281, 1.061],
          ],
        },
        { through: [YXY], do: [{ curves: ["tone(x)", null, null] }] },
        // Eq. 13, as printed.
        {
          matrix: [
            [1.7167, -0.3557, -0.2534],
            [-0.6667, 1.6165, 0.0158],
            [0.0176, -0.0428, 0.9421],
          ],
        },
        { undo: [CROSSTALK] },
      ],
      label: "BT.2446 method C, α ${crosstalk}",
    },
  },
  cite: CITE,
});
