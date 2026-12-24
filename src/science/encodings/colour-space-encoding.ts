/**
 * The colour space encoding (ISO 22028-1:2016, 3.14): the colour space, its digital encoding method
 * and value range. An additive RGB colour space is its primaries, its white point and its colour
 * component transfer function (3.3, note 2); the colour model says which coordinates the colours are
 * given in on it, or names a colour space of its own (CIELAB, OKLab, Jzazbz, …).
 */
import { COLOUR_MODELS, DIGITAL_ENCODINGS, OPERATORS, PRIMARIES, TRANSFER_FUNCTIONS, WHITES } from "../../blocks/registry.ts";
import { none } from "./named.ts";
import type { Cited } from "../described.ts";
import type { Field } from "./types.ts";

const ISO_RGB: Cited = [{ source: "iso22028_1", at: "3.3, note 2" }];
/** The luminance (cd/m²) of a white an encoding leaves unspecified: BT.2408's HDR reference white,
 * where CSS Color HDR puts SDR white too. */
export const DEFAULT_WHITE_LUMINANCE = 203;

export const COLOUR_SPACE_ENCODING: Field[] = [
  {
    id: "colourModel",
    group: "colour space encoding",
    name: { standard: "colour model" },
    definition:
      "Which coordinates the colours are given in: an additive RGB colour space's own (RGB) or a transform of it (HSL, …), or a colorimetric colour space of its own (CIELAB, OKLab, Jzazbz, …). ISO 22028-1 has no word for this; colour model is the common one.",
    value: "choice",
    options: [...COLOUR_MODELS.all],
    cite: [{ source: "iso22028_1", at: "3.5, note 1" }],
  },
  {
    id: "primaries",
    group: "colour space encoding",
    name: { standard: "colour primaries", aces: "primaries", resolve: "Color Space" },
    definition: "The three colours an additive RGB colour space mixes, as CIE xy chromaticities; none for a colour model that is a colour space of its own.",
    value: "choice",
    options: [none("No RGB primaries: the colour model is a colour space of its own."), ...PRIMARIES.all],
    measured: "primaries",
    cite: ISO_RGB,
  },
  {
    id: "colourSpaceWhitePoint",
    group: "colour space encoding",
    name: { standard: "colour space white point", aces: "white point" },
    definition: "The colour stimulus the colour space's values are normalized to. It may differ from the adapted white and from the reference medium's white.",
    value: "choice",
    options: [...WHITES.all],
    measured: "white",
    cite: [{ source: "iso22028_1", at: "3.15" }],
  },
  {
    id: "colourSpaceAdaptation",
    group: "colour space encoding",
    name: { standard: "adaptation to the colour space white" },
    definition:
      "How light seen at the adapted white is adapted to the colour space white before its values are worked out, where the two differ: what an ICC profile's chad tag records. CSS's lab() holds the light of a D65 display so, adapted to D50 by linear Bradford.",
    value: "choice",
    options: [
      none("The values are of the light as it is: a white other than the colour space's shows in them.", [{ source: "iso22028_1", at: "3.1, 3.15" }]),
      ...OPERATORS.all.filter(({ cones }) => cones),
    ],
    unset: { means: "Not adapted: the values are of the light as it is.", value: "none" },
    cite: [
      { source: "icc", at: "9.2.15: chromaticAdaptationTag" },
      { source: "css4", at: "10.10–10.11: XYZ adapted to the white Lab or Oklab uses, before converting" },
    ],
  },
  {
    id: "colourSpaceWhiteLuminance",
    group: "colour space encoding",
    name: { standard: "colour space white luminance" },
    definition:
      "The luminance of the colour space white point: what relative values of 1 (L* of 100) are, making them absolute colorimetric coordinates. The figure the app used to call reference white.",
    value: "luminance",
    unit: "cd/m²",
    usual: [1, 10000],
    applies: [
      {
        formula: "not isAbsolute(colourModel)",
        reason: "{colourModel=} takes absolute luminance: there's no white its values are relative to",
        cite: [{ source: "iso22028_1", at: "3.1" }],
      },
    ],
    unset: {
      means: "BT.2408's HDR reference white stands in, where CSS Color HDR puts SDR white too.",
      value: DEFAULT_WHITE_LUMINANCE,
      cite: [
        { source: "bt2408", at: "2.1, table 1: 203 cd/m²" },
        { source: "bt2100", at: "table 10: its floating-point R = G = B = 1.0 is HDR Reference White" },
        { source: "csshdr" },
      ],
    },
    requires: [
      { formula: "colourSpaceWhiteLuminance > 0", reason: "{colourSpaceWhiteLuminance} must be above 0", cite: [{ source: "iso22028_1", at: "3.1" }] },
    ],
    cite: [
      { source: "iso22028_1", at: "3.1, 3.15" },
      { source: "iccSrgb", at: "colour space: white point luminance" },
    ],
  },
  {
    id: "transferFunction",
    group: "colour space encoding",
    name: { standard: "colour component transfer function", aces: "transfer function", resolve: "Gamma" },
    definition: "A single-variable, monotonic function applied to each colour channel: a power law, a logarithm, or linear.",
    value: "choice",
    options: [none("No transfer function: the colour model has its own non-linearity."), ...TRANSFER_FUNCTIONS.all],
    cite: [{ source: "iso22028_1", at: "3.6" }],
  },
  {
    id: "digitalEncodingMethod",
    group: "colour space encoding",
    name: { standard: "digital encoding method" },
    definition: "How the values are quantized and stored, and so the colour space value range they can hold.",
    value: "choice",
    options: [...DIGITAL_ENCODINGS.all],
    applies: [
      {
        formula: "isCoded(colourModel)",
        reason: "{colourModel=}'s numbers aren't code values: no digital encoding method stores them, so they stay continuous",
        cite: [
          { source: "bt2100", at: "table 9: codes for R′G′B′, Y′C′BC′R and ICTCP" },
          { source: "icc", at: "6.3.4.2, tables 12–13: codes for CIELAB" },
        ],
      },
    ],
    unset: { means: "The values stay continuous: nothing is rounded or clipped to codes.", value: "continuous" },
    cite: [{ source: "iso22028_1", at: "3.14" }],
  },
];
