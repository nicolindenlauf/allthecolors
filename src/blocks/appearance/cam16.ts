import type { HopRule } from "../../science/encodings/types.ts";
import type { Space } from "../../science/chain/space.ts";
import { defineOperator } from "../define.ts";

/** What CAM16 sees on both sides: from the black converted from, 0, to the white its observer is adapted
 * to, 1. */
const SEEN: Space = { colourModel: "cam16", black: "black", white: "white" };

/** The surround CAM16 takes an encoding's for, by the room's light on a white over the adapted white
 * (eq. A2). */
const SURROUND = 'ambientIlluminance <= 0 ? "dark" : ambientIlluminance / pi / adaptedWhiteLuminance < 0.2 ? "dim" : "average"';

const background = (side: HopRule["side"]): HopRule => ({
  side,
  formula: "imageBackground > 0",
  reason: "CAM16 reads the background's luminance factor, its responses scaled by its inverse: the {imageBackground} must be above 0",
  cite: [{ source: "li2017", at: "Appendix A, step 0 (n = Y_b / Y_w)" }],
});

export default defineOperator({
  id: "cam16",
  order: 10,
  name: { standard: "CAM16: lightness, chroma and hue kept" },
  short: "CAM16",
  definition:
    "The colour that looks the same in the viewing environment converted to: its lightness, chroma and hue under the one converted from (CAM16), as a colour under the one converted to. A darker surround or background takes more contrast to look the same, a dimmer adapting field more colour. The medium's black and its adapted white stay as they are: the colours between them are matched, relative to them, as tone mapping then takes them.",
  performs: ["appearance"],
  exact: true,
  requires: [
    background("from"),
    background("to"),
    {
      side: "from",
      formula: "adaptedWhiteLuminance > mediumBlackLuminance",
      reason:
        "CAM16 reads the colours from the medium's black to the white the observer adapts to: the {adaptedWhiteLuminance} must lie above the {mediumBlackLuminance}",
      cite: [{ source: "iso22028_1", at: "3.2, 3.29" }],
    },
  ],
  reads: {
    from: { black: "valuesBlack", white: "adaptedWhiteLuminance", surroundFrom: SURROUND, adaptingFrom: "imageBackground" },
    to: { surroundTo: SURROUND, adaptingTo: "imageBackground" },
  },
  steps: {
    appearance: {
      in: SEEN,
      do: [],
      label: "CAM16, J C h kept: ${surroundFrom} surround, L_A ${adaptingFrom} cd/m² → ${surroundTo} surround, L_A ${adaptingTo} cd/m²",
    },
  },
  cite: [
    { source: "li2017", at: "Appendix A (CAM16 and its inverse; eqs. A1, A2)" },
    { source: "cie248", secondHand: true },
    {
      source: "iso22028_1",
      at: "3.11, note 1",
      verify: "That colour rendering's parts include compensating for differences in the input and output viewing conditions.",
    },
  ],
});
