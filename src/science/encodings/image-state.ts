/**
 * The image state (ISO 22028-1:2016, 3.25): whether the values estimate a scene, or a picture
 * rendered for (output-referred) or measured from (original-referred) a medium. And the adopted white:
 * the signals taken as a perfect white diffuser, whose luminance is what BT.2408 calls HDR reference
 * white.
 */
import { IMAGE_STATES } from "../../blocks/registry.ts";
import { DEFAULT_WHITE_LUMINANCE } from "./colour-space-encoding.ts";
import type { Field } from "./types.ts";

export const IMAGE_STATE: Field[] = [
  {
    id: "imageState",
    group: "image state",
    name: { standard: "image state", ocio: "reference space" },
    definition: "The rendering state of the image data.",
    value: "choice",
    options: [...IMAGE_STATES.all],
    cite: [{ source: "iso22028_1", at: "3.25" }],
  },
  {
    id: "adoptedWhiteLuminance",
    group: "image state",
    name: { standard: "adopted white luminance" },
    definition:
      "The luminance of the signals taken as a perfect white diffuser: diffuse white, BT.2408's HDR reference white (203 cd/m² for HDR). In SDR it is the medium's white; in HDR, headroom lies above it.",
    value: "luminance",
    unit: "cd/m²",
    usual: [1, 10000],
    requires: [
      { formula: "adoptedWhiteLuminance > 0", reason: "{adoptedWhiteLuminance} must be above 0", cite: [{ source: "iso22028_1", at: "3.4" }] },
      {
        formula: "adoptedWhiteLuminance <= mediumWhiteLuminance",
        reason: "Diffuse white can't be brighter than the {mediumWhiteLuminance}, the medium's brightest neutral",
        cite: [{ source: "iso22028_1", at: "3.30" }],
      },
    ],
    unset: {
      means:
        "Diffuse white is the colour space white: its {colourSpaceWhiteLuminance}. Where the {transferFunction} is absolute (PQ's 1 is 10 000 cd/m², no diffuse white), BT.2408's HDR reference white, 203 cd/m².",
      formula: `isAbsolute(transferFunction) ? ${DEFAULT_WHITE_LUMINANCE} : colourSpaceWhiteLuminance`,
      cite: [{ source: "bt2408", at: "2.1, table 1" }],
    },
    cite: [{ source: "iso22028_1", at: "3.4" }, { source: "bt2408" }],
  },
];
