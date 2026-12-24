/** What transfer functions fix or require of the encoding they are in, shared by several (a helper,
 * not a block: blocks have a default export). */
import type { Cite, Lock, Rule } from "../../science/encodings/types.ts";

const PICTURE: Rule = { formula: "isPicture(imageState)", reason: "picture-referred", cite: [{ source: "iso22028_1", at: "3.34" }] };
const ENDS_AT_1: Rule = {
  formula: "not isExtended(digitalEncodingMethod)",
  reason: "its digital encoding method holds nothing beyond 0 and 1",
  cite: [{ source: "iccScRgb", at: "encoding range" }],
};

const atTheMediumsWhite =
  (when: Rule[]) =>
  (cite: readonly Cite[]): Lock[] => [
    {
      field: "colourSpaceWhiteLuminance",
      formula: "mediumWhiteLuminance",
      when,
      reason: "{transferFunction=} encodes a picture up to its medium's white: 1 is the {mediumWhiteLuminance}",
      cite,
    },
    {
      field: "adoptedWhiteLuminance",
      formula: "mediumWhiteLuminance",
      when,
      reason: "{transferFunction=} has no headroom: diffuse white is the {mediumWhiteLuminance}",
      cite: [...cite, { source: "bt2408", at: "5.1.1: 100 % SDR is scaled to HDR Reference White" }],
    },
  ];

/** An SDR transfer function encodes a picture up to its medium's white: 1 is that white, and the
 * adopted white is there too (no headroom), unless the values go beyond 1 (scRGB's do). */
export const upToTheMediumsWhite = atTheMediumsWhite([PICTURE, ENDS_AT_1]);
/** An SDR display's EOTF: its signal 1 is its white whatever holds the signal. */
export const shownAtTheMediumsWhite = atTheMediumsWhite([PICTURE]);

export const sceneOnly = (cite: readonly Cite[]): Rule[] => [
  { field: "imageState", in: ["scene-referred"], reason: "{transferFunction=} encodes scene-referred values", cite },
];
