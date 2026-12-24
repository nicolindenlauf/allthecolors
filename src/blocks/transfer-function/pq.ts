import type { Pieces } from "../../science/chain/curve.ts";
import { defineTransferFunction } from "../define.ts";
import { BT709_OETF } from "./bt709-oetf.ts";

/** ST 2084's inverse EOTF: luminance in cd/m² to signal. Below 0, where the source has nothing, its mirror
 * image, as OpenColorIO has it. */
export const PQ: Pieces = {
  let: { m1: "2610 / 16384", m2: "2523 / 4096 * 128", c1: "3424 / 4096", c2: "2413 / 4096 * 32", c3: "2392 / 4096 * 32" },
  mirror: true,
  to: 10000,
  pieces: [{ is: "((c1 + c2 * (x / 10000)^m1) / (1 + c3 * (x / 10000)^m1))^m2" }],
};

export default defineTransferFunction({
  id: "pq",
  order: 80,
  name: { standard: "PQ", aces: "ST 2084", resolve: "ST2084" },
  definition:
    "The perceptual quantizer: absolute display luminance from 0 to 10 000 cd/m², spaced to match the eye's contrast sensitivity. Below 0, where the source has nothing, its mirror image: colours outside the primaries keep their light.",
  absolute: true,
  gives: "signal",
  curve: PQ,
  light: "cd/m²",
  // BT.2100's reference PQ OOTF (table 4): G1886[G709[E]], G709 BT.709's OETF of 59.5208 E, as BT.2390
  // (5.3.1, eq. (2)) writes it (table 4 rounds its linear part, 267.84 E up to 0.0003024), G1886
  // BT.1886's EOTF on a display of 100 cd/m² and no black.
  ootf: [{ curve: { let: { oetf: BT709_OETF }, from: 0, pieces: [{ is: "100 * oetf(59.5208 * x)^2.4" }] } }],
  requires: [
    {
      field: "imageState",
      in: ["output-referred"],
      reason: "{transferFunction:pq} encodes absolute display light: output-referred",
      cite: [{ source: "bt2100", at: "table 4" }, { source: "st2084" }],
    },
    { formula: "mediumWhiteLuminance <= 10000", reason: "{transferFunction:pq}'s signal ends at 10 000 cd/m²", cite: [{ source: "st2084" }] },
  ],
  locks: [{ field: "colourSpaceWhiteLuminance", value: 10000, reason: "{transferFunction:pq}'s signal 1 is 10 000 cd/m²", cite: [{ source: "st2084" }] }],
  cite: [
    { source: "st2084", at: "4, 5" },
    { source: "bt2100", at: "table 4: the EOTF; the reference OOTF" },
    { source: "bt2390", at: "5.3.1, eq. (2): G709, BT.709's OETF of 59.5208 E" },
  ],
});
