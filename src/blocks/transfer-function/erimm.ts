import { defineTransferFunction } from "../define.ts";
import { sceneOnly } from "./rules.ts";

export default defineTransferFunction({
  id: "erimm",
  order: 71,
  name: { standard: "ERIMM RGB" },
  definition:
    "ERIMM RGB's curve: logarithmic from a thousandth of a perfect white diffuser's light to 316 times it, linear below e thousandths, for scenes of a negative film's range.",
  gives: "signal",
  curve: {
    let: { logEmin: -3, logEclip: 2.5, Et: "exp(1) * 10^logEmin" },
    from: 0,
    to: "10^logEclip",
    pieces: [{ upTo: "Et", is: "(log10(Et) - logEmin) / (logEclip - logEmin) * x / Et" }, { is: "(log10(x) - logEmin) / (logEclip - logEmin)" }],
  },
  light: "relative",
  requires: sceneOnly([{ source: "iccErimmRgb", at: "image state" }]),
  recommends: [
    { field: "primaries", in: ["romm"], reason: "{transferFunction:erimm} is standardised with {primaries:romm}", cite: [{ source: "iccErimmRgb" }] },
  ],
  cite: [
    { source: "spaulding2000", at: "eq. (15), table 3" },
    { source: "iccErimmRgb", at: "encoding range, 0 to 316.2 (the curve it prints is ROMM RGB's, which ends at 1)" },
  ],
});
