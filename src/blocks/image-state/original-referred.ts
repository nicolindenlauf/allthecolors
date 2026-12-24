import { defineImageState } from "../define.ts";

export default defineImageState({
  id: "original-referred",
  order: 30,
  name: { standard: "original-referred" },
  definition: "The colour-space coordinates of a two-dimensional hardcopy or softcopy original, as scanning artwork, prints or transparencies gives them.",
  picture: true,
  cite: [{ source: "iso22028_1", at: "3.32" }],
});
