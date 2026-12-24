import { CIE_UV } from "../colour-model/rules.ts";
import { defineOperator, fromGamut } from "../define.ts";

export default defineOperator({
  id: "bt2407",
  order: 25,
  name: { standard: "BT.2407 soft clip (annex 5)" },
  short: "BT.2407 soft clip",
  definition:
    "BT.2407 annex 5's gamut conversion: each colour's luminance kept, its chromaticity (u′v′) moved toward the white, the source's gamut at that luminance mapped onto the target's by a soft clip that leaves the inner 80 % as it is. Reversible. The annex goes from BT.2020 to BT.709; here from the gamut converted from into the one converted to. Where the source's reaches no farther, or the luminance is outside the medium's, of which the annex says nothing, it is clipped to the boundary.",
  performs: ["gamutMapping"],
  exact: false,
  requires: [fromGamut("BT.2407", [{ source: "bt2407", at: "annex 5: A5.3–A5.6" }])],
  recommends: [
    {
      side: "from",
      field: "primaries",
      in: ["bt2020"],
      reason: "BT.2407 converts from {primaries:bt2020}",
      cite: [{ source: "bt2407", at: "1, annex 5" }],
    },
  ],
  steps: {
    gamutMapping: {
      in: { colourModel: "xyz", onMedium: true },
      do: [
        {
          through: [CIE_UV, { polar: [1, 2] }],
          do: [
            { curves: [{ from: 0, to: 1, pieces: [{ is: "x" }] }, null, null] },
            // Eq. 5-4, the soft clipping function, on distances from the white rather than their ratios to
            // the target's: T and S are how far the target's gamut reaches and the source's (α = S/T − 1),
            // from 1 − β on a quadratic Bézier through (1 − β, 1 − β), (1, 1) and (1 + α, 1). What its root is
            // taken of goes from β² to α² along it, written so: as printed it can round to below 0.
            {
              curves: [
                null,
                {
                  let: { T: "edge(Y, h)", S: "sourceEdge(Y, h)", beta: 0.2, B: "beta * T", knee: "S > T ? T - B : T" },
                  from: 0,
                  to: "max(S, T)",
                  pieces: [
                    { upTo: "knee", is: "x" },
                    { is: "x - (S - T) * ((x + B - T) / (B + sqrt((B^2 * (S - x) + (S - T)^2 * (x + B - T)) / (S - T + B))))^2" },
                  ],
                },
                null,
              ],
              names: ["Y", null, "h"],
            },
          ],
        },
      ],
      label: "BT.2407 soft clip",
    },
  },
  cite: [{ source: "bt2407", at: "annex 5: A5.3–A5.6, eq. 5-4, β = 0.2" }],
});
