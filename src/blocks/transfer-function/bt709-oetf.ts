import type { Pieces } from "../../science/chain/curve.ts";
import { defineTransferFunction } from "../define.ts";
import { sceneOnly } from "./rules.ts";

/** BT.709 part 1, 1.2: scene light L, 1 its reference white, to signal V; and below 0 as xvYCC has it. */
export const BT709_OETF: Pieces = { mirror: true, pieces: [{ below: 0.018, is: "4.5 * x" }, { is: "1.099 * x^0.45 - 0.099" }] };

export default defineTransferFunction({
  id: "bt709-oetf",
  order: 72,
  name: { standard: "BT.709 OETF" },
  definition: "The reference camera's curve of SDTV and HDTV: scene light, 1 the reference white. xvYCC's too, which has it beyond 1 and, mirrored, below 0.",
  gives: "signal",
  curve: BT709_OETF,
  light: "relative",
  requires: sceneOnly([{ source: "bt709", at: "part 1, 1.2: L, the luminance of the image" }]),
  cite: [
    { source: "bt709", at: "part 1, 1.2" },
    { source: "bt601", at: "3.6.3" },
    { source: "h273", at: "table 3, values 1, 6 and 11 (IEC 61966-2-4, xvYCC)" },
  ],
});
