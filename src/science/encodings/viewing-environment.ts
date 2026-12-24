/**
 * The reference viewing environment (ISO 22028-1:2016, 3.9, the intended image viewing environment),
 * as the ICC's colour encoding registry lists it for each encoding: the image background (proximal
 * field), the surround, the ambient illuminance, and the white the observer adapts to. CAM16 reads it
 * (blocks/colour-model/cam16.ts), in an encoding of its own and where a conversion compensates for
 * viewing conditions; a colorimetric conversion reads none of it but the adapted white's chromaticity,
 * which light is seen at.
 */
import { WHITES } from "../../blocks/registry.ts";
import type { Field, Rule } from "./types.ts";

const atLeastZero = (field: string): Rule[] => [
  { formula: `${field} >= 0`, reason: `{${field}} can't be negative`, cite: [{ source: "iso22028_1", at: "3.1" }] },
];

export const VIEWING_ENVIRONMENT: Field[] = [
  {
    id: "imageBackground",
    group: "reference viewing environment",
    name: { standard: "image background" },
    definition:
      "The luminance of the field right around the image (the proximal field): a surface behind it, or the rest of the screen. CAM16 adapts to it (its adapting luminance L_A) and reads it over the adapted white's (its background, Y_b): a darker one takes more contrast to look the same.",
    value: "luminance",
    unit: "cd/m²",
    usual: [0, 1000],
    unset: {
      means: "A grey of 20 % of the {adaptedWhiteLuminance}, as sRGB and Adobe RGB (1998) give their image backgrounds: CAM16's background of 20.",
      formula: "0.2 * adaptedWhiteLuminance",
      cite: [
        { source: "iccSrgb", at: "image background" },
        { source: "iccAdobeRgb", at: "image background" },
      ],
    },
    requires: atLeastZero("imageBackground"),
    cite: [
      { source: "iccSrgb", at: "image background (proximal field)" },
      { source: "cie248", secondHand: true },
    ],
  },
  {
    id: "surround",
    group: "reference viewing environment",
    name: { standard: "viewing surround" },
    definition:
      "The luminance of the field around the background: the room. Where no ambient illuminance is given, it stands in for the room's light: as a white's, the least light a surround so bright shows.",
    value: "luminance",
    unit: "cd/m²",
    usual: [0, 1000],
    unset: { means: "No light around the background: a dark room, as a cinema's.", value: 0 },
    requires: atLeastZero("surround"),
    cite: [
      { source: "iccSrgb", at: "viewing surround" },
      { source: "cie248", secondHand: true },
    ],
  },
  {
    id: "ambientIlluminance",
    group: "reference viewing environment",
    name: { standard: "ambient illuminance" },
    definition:
      "The light falling on the medium from the room, in lux: the source of viewing flare on a display. A white in the room shows it over π, in cd/m²: over the adapted white's luminance, CAM16's surround ratio, the surround dark at 0, dim below 0.2, average from it. A brighter surround takes less contrast to look the same.",
    value: "illuminance",
    unit: "lx",
    unset: {
      means:
        "The room's light the {surround} shows, taken as a white's (π times its luminance): the least light it shows, a darker surface in it showing more.",
      formula: "pi * surround",
      cite: [{ source: "li2017", at: "Appendix A, eqs. A1 (E_W = π L_W) and A2" }],
    },
    requires: atLeastZero("ambientIlluminance"),
    cite: [
      { source: "iccSrgb", at: "ambient illuminance" },
      { source: "iso22028_1", at: "3.43" },
    ],
  },
  {
    id: "adaptedWhiteChromaticity",
    group: "reference viewing environment",
    name: { standard: "adapted white chromaticity" },
    definition: "The chromaticity of the white an observer adapted to the viewing environment judges perfectly achromatic.",
    value: "choice",
    // A chromatic adaptation transform takes colours from one adapted white to another, losing nothing.
    options: [...WHITES.all],
    // A measured medium white stands in for it, so it takes numbers as the medium white does.
    measured: "white",
    unset: {
      means:
        "The observer is adapted to the medium's white ({mediumWhiteChromaticity}); without a medium, to the {colourSpaceWhitePoint}. Chromatic adaptation starts and ends there.",
      formula: "mediumWhiteChromaticity",
    },
    cite: [
      { source: "iso22028_1", at: "3.2" },
      { source: "iccRommRgb", at: "adapted white point chromaticity" },
    ],
  },
  {
    id: "adaptedWhiteLuminance",
    group: "reference viewing environment",
    name: { standard: "adapted white luminance" },
    definition:
      "The luminance of that white: what a perfect white diffuser would have in the viewing environment. CAM16 reads the background and the room's light relative to it, and the colours on it (100 its white).",
    value: "luminance",
    unit: "cd/m²",
    unset: {
      means: "The observer is adapted to the encoding's diffuse white: its {adoptedWhiteLuminance}.",
      formula: "adoptedWhiteLuminance",
      cite: [
        {
          source: "iso22028_1",
          at: "3.1, 3.2",
          verify: "That an output-referred encoding's adopted white is the white its observer adapts to in its reference viewing environment.",
        },
      ],
    },
    requires: [
      {
        formula: "adaptedWhiteLuminance > 0",
        reason: "The {adaptedWhiteLuminance} must be above 0: a white gives light",
        cite: [{ source: "iso22028_1", at: "3.2" }],
      },
    ],
    cite: [
      { source: "iso22028_1", at: "3.2" },
      { source: "iccRommRgb", at: "adapted white point luminance" },
    ],
  },
];
