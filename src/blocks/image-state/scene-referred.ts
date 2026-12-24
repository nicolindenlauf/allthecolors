import { defineImageState } from "../define.ts";

export default defineImageState({
  id: "scene-referred",
  order: 10,
  name: { standard: "scene-referred", aces: "scene-referred", ocio: "scene-referred" },
  definition: "Estimates of the colour-space coordinates of the elements of a scene: typically relative, made absolute by a scale (exposure).",
  picture: false,
  locks: [
    {
      field: "adoptedWhiteLuminance",
      formula: "colourSpaceWhiteLuminance",
      reason: "{imageState:scene-referred} values put a perfect white diffuser at 1 (a luminance factor of unity)",
      cite: [{ source: "iso22028_1", at: "3.4, 3.36 note 3" }],
    },
  ],
  cite: [{ source: "iso22028_1", at: "3.36" }],
});
