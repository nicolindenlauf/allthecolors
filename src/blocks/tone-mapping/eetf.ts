import type { Space } from "../../science/chain/space.ts";
import { defineOperator, toPicture } from "../define.ts";
import { PQ } from "../transfer-function/pq.ts";

const ICTCP: Space = { colourModel: "ictcp", primaries: "bt2020", colourSpaceWhitePoint: "d65", colourSpaceAdaptation: "bradford", transferFunction: "pq" };
/** How ICtCp's chroma follows its intensity, as the annex suggests. Of an intensity of 0 the first ratio
 * leaves none; nor below, which the annex doesn't have (light beyond the eye's cones, as a camera gives
 * a deep blue), and where the ratios would turn the chroma round and blow it up. */
const CHROMA = "x * (tone(I) == I ? 1 : I > 0 ? min(I / tone(I), tone(I) / I) : 0)";

export default defineOperator({
  id: "eetf",
  order: 30,
  name: { standard: "BT.2408 EETF" },
  definition:
    "BT.2408's EETF (annex 5; in BT.2390 up to its 8th edition) on ICtCp's intensity, chroma scaled with it: unchanged below the knee, a Hermite spline from the source's peak down to the medium's white, a lift to its black. The adopted white goes to the adopted white first.",
  performs: ["toneMapping"],
  exact: false,
  requires: [toPicture("The EETF maps to a reference medium's white and black: the encoding of the picture needs one", [{ source: "bt2408", at: "annex 5" }])],
  params: [
    {
      id: "scenePeak",
      name: { standard: "scene's peak luminance", resolve: "Timeline Working Luminance" },
      definition:
        "The highest luminance the tone curve maps where the encoding on the scene's side is scene-referred, and so has no reference medium of its own.",
      is: "number",
      unit: "cd/m²",
      default: 1000,
      min: 1,
      max: 10000,
      applies: [
        {
          side: "from",
          field: "imageState",
          in: ["scene-referred"],
          reason: "the encoding has a medium white of its own",
          cite: [{ source: "bt2408", at: "annex 5" }],
        },
      ],
      cite: [{ source: "bt2408", at: "annex 5" }],
    },
  ],
  reads: {
    from: {
      sourceBlack: "mediumBlackLuminance",
      sourceWhite: "isPicture(imageState) ? mediumWhiteLuminance : scenePeak",
      sourceAdopted: "adoptedWhiteLuminance",
    },
    to: { targetBlack: "mediumBlackLuminance", targetWhite: "mediumWhiteLuminance", targetAdopted: "adoptedWhiteLuminance" },
  },
  let: {
    pq: PQ,
    k: "targetAdopted / sourceAdopted",
    // Step 1: the source's range, on which minLum and maxLum are the target's black and white.
    lo: "pq(sourceBlack * k)",
    hi: "pq(sourceWhite * k)",
    minLum: "(pq(targetBlack) - lo) / (hi - lo)",
    maxLum: "(pq(targetWhite) - lo) / (hi - lo)",
    // Steps 2 and 4: a Hermite spline from the knee KS up.
    KS: "1.5 * maxLum - 0.5",
    spline: {
      to: 1,
      pieces: [
        { upTo: "KS", is: "x" },
        {
          is: "(2 * ((x - KS) / (1 - KS))^3 - 3 * ((x - KS) / (1 - KS))^2 + 1) * KS + (((x - KS) / (1 - KS))^3 - 2 * ((x - KS) / (1 - KS))^2 + (x - KS) / (1 - KS)) * (1 - KS) + (3 * ((x - KS) / (1 - KS))^2 - 2 * ((x - KS) / (1 - KS))^3) * maxLum",
        },
      ],
    },
    // Step 3: the black lifted.
    lifted: { from: 0, to: 1, pieces: [{ is: "x + minLum * (1 - x)^4" }] },
    tone: { from: "lo", to: "hi", pieces: [{ is: "lifted(spline((x - lo) / (hi - lo))) * (hi - lo) + lo" }] },
  },
  steps: {
    toneMapping: {
      in: { ...ICTCP, times: "k" },
      out: ICTCP,
      do: [{ curves: [null, CHROMA, CHROMA], names: ["I", null, null] }, { curves: ["tone(x)", null, null] }],
      label: 'BT.2408 EETF, ${sourceWhite * k} → ${targetWhite} cd/m² (adopted white ×${k} first)${maxLum >= 1 ? ": nothing to compress" : ""}',
    },
  },
  cite: [{ source: "bt2408", at: "annex 5: steps 1–5, and in ICTCP, CT and CP scaled by min(I1/I2, I2/I1)" }],
});
