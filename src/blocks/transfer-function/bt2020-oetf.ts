import type { Pieces } from "../../science/chain/curve.ts";
import { defineTransferFunction } from "../define.ts";
import { sceneOnly } from "./rules.ts";

/** BT.2020, table 4: BT.709's curve, its two parts meeting smoothly (eqs. (1), (2): α and β solve them). */
export const BT2020_OETF: Pieces = {
  mirror: true,
  let: { beta: 0.018053968510807, alpha: "1 + 5.5 * beta" },
  pieces: [{ below: "beta", is: "4.5 * x" }, { is: "alpha * x^0.45 - (alpha - 1)" }],
};

export default defineTransferFunction({
  id: "bt2020-oetf",
  order: 74,
  name: { standard: "BT.2020 OETF" },
  definition:
    "BT.709's OETF with its two parts meeting smoothly: a camera's light, 1 the reference white. Below 0, where the source has nothing, its mirror image.",
  gives: "signal",
  curve: BT2020_OETF,
  light: "relative",
  requires: sceneOnly([{ source: "bt2020", at: "table 4: E is proportional to the light a reference camera detects" }]),
  cite: [
    { source: "bt2020", at: "table 4, eqs. (1), (2)" },
    { source: "h273", at: "8.2: α and β; table 3, values 1, 6, 14 and 15" },
  ],
});
