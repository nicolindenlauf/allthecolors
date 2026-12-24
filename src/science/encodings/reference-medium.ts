/**
 * The reference medium (ISO 22028-1:2016, 3.9): the real or virtual medium a picture-referred
 * encoding is for, by its white and black points (3.30, 3.29) and its colour gamut (3.8). A
 * scene-referred encoding has none (3.9, note 2).
 */
import { PRIMARIES, WHITES } from "../../blocks/registry.ts";
import type { Field, Rule } from "./types.ts";

/** Primaries as the gamut a medium produces: the white a standard gives them with is the white the
 * medium shows them at, its {mediumWhiteChromaticity}, not its colour space's (DCI's projector shows
 * P3 at the DCI white whatever the DCDM's X′Y′Z′; CSS's lab() is on D50, its display's gamut on D65). */
const boundingAGamut = <P extends { recommends?: readonly Rule[] }>(primaries: P): P => ({
  ...primaries,
  recommends: primaries.recommends?.map((rule) =>
    "field" in rule && rule.field === "colourSpaceWhitePoint" ? { ...rule, field: "mediumWhiteChromaticity" as const } : rule,
  ),
});

/** Only a picture has a reference medium. */
const PICTURE_ONLY: Rule[] = [
  {
    formula: "isPicture(imageState)",
    reason: "A {imageState:scene-referred} encoding has no reference medium",
    cite: [{ source: "iso22028_1", at: "3.9, note 2" }],
  },
];

export const REFERENCE_MEDIUM: Field[] = [
  {
    id: "mediumWhiteLuminance",
    group: "reference medium",
    name: { standard: "medium white point luminance", aces: "peak luminance" },
    definition: "The luminance of the neutral colour with the highest luminance the medium produces in normal use: a display's peak white.",
    value: "luminance",
    unit: "cd/m²",
    usual: [1, 10000],
    applies: PICTURE_ONLY,
    unset: {
      means: "The medium's white is the colour space white: its {colourSpaceWhiteLuminance}, so nothing lies above it.",
      formula: "colourSpaceWhiteLuminance",
    },
    requires: [{ formula: "mediumWhiteLuminance > 0", reason: "{mediumWhiteLuminance} must be above 0", cite: [{ source: "iso22028_1", at: "3.30" }] }],
    cite: [{ source: "iso22028_1", at: "3.30" }],
  },
  {
    id: "mediumWhiteChromaticity",
    group: "reference medium",
    name: { standard: "medium white point chromaticity" },
    definition:
      "The chromaticity of that white. It may differ from the colour space white point (a DCI P3 picture shown with a D65 white). A display's own, measured (or as it declares it), is given as its x and y.",
    value: "choice",
    applies: PICTURE_ONLY,
    options: [...WHITES.all],
    measured: "white",
    unset: { means: "The medium's white has the {colourSpaceWhitePoint}'s chromaticity.", formula: "colourSpaceWhitePoint" },
    cite: [{ source: "iso22028_1", at: "3.15 note 1, 3.30" }],
  },
  {
    id: "mediumBlackLuminance",
    group: "reference medium",
    name: { standard: "medium black point luminance" },
    definition: "The luminance of the neutral colour with the lowest luminance the medium produces in normal use: a display's black.",
    value: "luminance",
    unit: "cd/m²",
    usual: [0, 10],
    applies: PICTURE_ONLY,
    unset: { means: "The medium's black gives no light: 0 cd/m².", value: 0 },
    requires: [
      { formula: "mediumBlackLuminance >= 0", reason: "{mediumBlackLuminance} can't be negative", cite: [{ source: "iso22028_1", at: "3.29" }] },
      {
        formula: "mediumBlackLuminance < mediumWhiteLuminance",
        reason: "The {mediumBlackLuminance} must lie below the {mediumWhiteLuminance}",
        cite: [{ source: "iso22028_1", at: "3.28, 3.29, 3.30" }],
      },
    ],
    cite: [{ source: "iso22028_1", at: "3.29" }],
  },
  {
    id: "colourGamut",
    group: "reference medium",
    name: { standard: "colour gamut", aces: "limiting primaries", resolve: "Limit Output Gamut" },
    definition:
      "The solid of colours the medium can produce: here by the primaries that bound it, its colour space's own or a smaller set inside them. A display's own, measured (or as it declares them), are given as their x and y.",
    value: "choice",
    applies: PICTURE_ONLY,
    measured: "gamut",
    options: [
      {
        id: "primaries",
        name: { standard: "its colour primaries" },
        definition:
          "The colour space's own primaries bound the gamut: whichever the encoding has. Where a colour model with no primaries of its own is chosen (OKLCh), the gamut becomes the primaries it had, as the medium stays the same.",
        standsFor: "primaries",
        cite: [{ source: "iso22028_1", at: "3.8" }],
      },
      ...PRIMARIES.all.map(boundingAGamut),
    ],
    unset: { means: "The colour space's own {primaries} bound the gamut.", value: "primaries" },
    requires: [
      {
        formula: 'not equalText(colourGamut, "none")',
        reason: "A picture's {colourGamut} is bounded by primaries: {colourModel=} has no {primaries} of its own, so the gamut has to name them",
        cite: [{ source: "iso22028_1", at: "3.8" }],
      },
      {
        formula: "mixes(colourGamut, mediumWhiteChromaticity)",
        reason: "The medium produces its white, so its {colourGamut} holds it: the {mediumWhiteChromaticity} lies inside the gamut's primaries",
        cite: [{ source: "iso22028_1", at: "3.8, 3.30" }],
      },
    ],
    recommends: [
      {
        formula: "within(colourGamut, primaries) or isExtended(digitalEncodingMethod)",
        reason:
          "A {colourGamut} beyond the {primaries} needs negative values: only continuous and float encodings, and integers with a scaling of their own (scRGB's), carry them",
        cite: [{ source: "iccScRgb", at: "encoding range" }],
      },
    ],
    cite: [{ source: "iso22028_1", at: "3.8" }],
  },
];
