import { defineTransferFunction } from "../define.ts";
import { BT709_OETF } from "./bt709-oetf.ts";
import { shownAtTheMediumsWhite } from "./rules.ts";

export default defineTransferFunction({
  id: "bt1886",
  order: 30,
  name: { standard: "BT.1886", resolve: "Gamma 2.4" },
  definition: "The reference EOTF of HDTV flat panels: a 2.4 power between the display's black and white luminance.",
  gives: "light",
  // L = a · max(V + b, 0)^2.4, on its display of white Lw and black Lb.
  curve: {
    let: {
      Lw: "mediumWhiteLuminance",
      Lb: "mediumBlackLuminance",
      a: "(Lw^(1 / 2.4) - Lb^(1 / 2.4))^2.4",
      b: "Lb^(1 / 2.4) / (Lw^(1 / 2.4) - Lb^(1 / 2.4))",
    },
    from: "-b",
    pieces: [{ is: "a * (x + b)^2.4" }],
  },
  light: "cd/m²",
  // SDR's: BT.709's OETF, then this EOTF.
  ootf: [{ curve: BT709_OETF }, { undo: ["transferFunction"] }],
  requires: [
    {
      field: "imageState",
      in: ["output-referred"],
      reason: "{transferFunction:bt1886} is a display's EOTF: it gives display light",
      cite: [{ source: "bt1886" }],
    },
  ],
  locks: shownAtTheMediumsWhite([{ source: "iccBt709", at: "white point luminance" }]),
  cite: [
    { source: "bt1886" },
    { source: "iccBt709", at: "EOTF" },
    { source: "bt2390", at: "5.3.1, eq. (1): SDR's OOTF, BT.709's OETF through BT.1886's EOTF" },
    { source: "bt709", at: "part 1, 1.2: the OETF" },
  ],
});
