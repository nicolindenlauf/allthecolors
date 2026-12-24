// SPDX-License-Identifier: Apache-2.0
// Copyright Contributors to the ACES Project (the transform's numbers, from aces-core).

import type { Aces2Numbers } from "../../science/aces2.ts";
import { defineOperator, toPicture } from "../define.ts";
import ap0 from "../primaries/ap0.ts";
import ap1 from "../primaries/ap1.ts";
import aces from "../white/aces.ts";

/** The transform's numbers, as the Academy's CTL has them (Lib.Academy.OutputTransform and
 * Lib.Academy.Tonescale, their globals and init_TSParams). */
const NUMBERS: Aces2Numbers = {
  input: { red: ap0.red, green: ap0.green, blue: ap0.blue, white: aces.xy },
  reach: { red: ap1.red, green: ap1.green, blue: ap1.blue, white: aces.xy },
  cam: {
    primaries: { red: [0.8336, 0.1735], green: [2.3854, -1.4659], blue: [0.087, -0.125], white: [0.333, 0.333] },
    refLuminance: 100,
    adapting: 100,
    background: 20,
    surround: { c: 0.59, Nc: 0.9 },
    response: { exponent: 0.42, offset: 27.13, scale: 400, highest: 0.99 },
    opponent: [
      [2, 1, 1 / 20],
      [1, -12 / 11, 1 / 11],
      [1 / 9, 1 / 9, -2 / 9],
    ],
    colourfulness: 43,
  },
  tonescale: { n_r: 100, g: 1.15, c: 0.18, c_d: 10.013, w_g: 0.14, t_1: 0.04, r_hit_min: 128, r_hit_max: 896, forwardLimit: 8 },
  chroma: {
    compress: 2.4,
    compressFact: 3.3,
    expand: 1.3,
    expandFact: 0.69,
    expandLeast: 0.2,
    expandThr: 0.5,
    norm: { cos: [11.34072, 16.46899, 7.8838], sin: [14.66441, -6.37224, 9.19364], plus: 77.12896, peak: [0.03379, 0.30596, -0.45135] },
    toe: 0.001,
  },
  gamut: {
    smoothCusps: 0.12,
    smoothM: 0.27,
    cuspMidBlend: 1.3,
    focusGainBlend: 0.3,
    focusGainLeast: 0.0001,
    focusDistance: 1.35,
    focusDistanceScaling: 1.75,
    compressionThreshold: 0.75,
    lowerHullGamma: [1.14, 0.07],
  },
  tables: {
    size: 360,
    reachCuspTolerance: 1e-3,
    displayCuspTolerance: 1e-7,
    reachM: { step: 50, most: 1300, tolerance: 1e-2 },
    gamma: { most: 5, step: 0.4, accuracy: 1e-5, testPositions: [0.01, 0.1, 0.5, 0.8, 0.99] },
  },
};

export default defineOperator({
  id: "aces2",
  order: 50,
  name: { standard: "ACES 2.0 output transform", aces: "ACES 2.0 Output Transform", ocio: "ACES 2.0 display view transform", resolve: "ACES 2.0" },
  short: "ACES 2.0",
  definition:
    "ACES 2.0's display rendering transform: its tonescale and chroma compression in JMh, then its gamut compression into the limiting primaries, ending at the limiting white. It replaces tone mapping, gamut mapping, chromatic adaptation and viewing condition compensation: its JMh is read under viewing conditions of its own (L_A 100 cd/m², Y_b 20, a dim surround), whatever the encodings give.",
  performs: ["toneMapping", "gamutMapping", "chromaticAdaptation", "appearance"],
  exact: false,
  inverse: {
    name: { standard: "ACES 2.0 output transform, inverse", aces: "ACES 2.0 inverse Output Transform" },
    short: "ACES 2.0 inverse",
    order: 60,
    definition: "ACES 2.0's display rendering undone: a picture as the scene-referred ACES values that render to it, for the peak it was rendered for.",
    label: "ACES 2.0 output transform inverted, from a peak of ${peak} cd/m²",
  },
  requires: [
    toPicture("ACES 2.0 renders for a display: the encoding of the picture needs a reference medium (its white and limiting gamut)", [{ source: "aces2" }]),
  ],
  recommends: [
    {
      side: "from",
      field: "imageState",
      in: ["scene-referred"],
      reason: "ACES 2.0 renders scene-referred ACES values: rendering a picture again changes it",
      cite: [{ source: "aces2" }],
    },
  ],
  params: [
    {
      id: "peak",
      name: { standard: "peak luminance rendered for", aces: "peak luminance" },
      definition:
        "The peak ACES 2.0 renders for, which it puts at the medium's white. The two need not be the same: a cinema's 48 cd/m² white shows the rendering for 100, its 108 the one for 225.",
      is: "number",
      unit: "cd/m²",
      min: 100,
      max: 10000,
      unset: {
        side: "to",
        label: "the medium's",
        means: "The medium's own white, as far as ACES 2.0 renders for it: its {mediumWhiteLuminance}, 100 cd/m² at least and 10 000 at most.",
        formula: "min(max(mediumWhiteLuminance, 100), 10000)",
        cite: [
          {
            source: "aces2",
            verify:
              "A medium below 100 cd/m² (sRGB's 80) gets the 100 cd/m² rendering scaled to its white: the app's choice. Whether ACES 2.0's own SDR outputs do the same for an 80 cd/m² sRGB display.",
          },
        ],
      },
      cite: [{ source: "aces2" }, { source: "ocioAcesConfig", at: "its cinema views: 48, 108 and 300 cd/m² shown, 100, 225 and 625 rendered for" }],
    },
  ],
  reads: { from: { sourceAdopted: "adoptedWhiteLuminance" } },
  steps: {
    toneMapping: {
      in: { colourModel: "rgb", primaries: "ap0", colourSpaceWhitePoint: "aces", colourSpaceAdaptation: "bradford", white: "sourceAdopted" },
      out: { colourModel: "rgb", onMedium: true },
      do: [{ run: "aces2", part: "render", peak: "peak", numbers: NUMBERS }],
      label: "ACES 2.0 tonescale and chroma compression, peak ${peak} cd/m²",
    },
    gamutMapping: {
      in: { colourModel: "rgb", onMedium: true },
      do: [{ run: "aces2", part: "compress", peak: "peak", numbers: NUMBERS }],
      label: "ACES 2.0 gamut compression",
    },
  },
  cite: [{ source: "aces2" }],
});
