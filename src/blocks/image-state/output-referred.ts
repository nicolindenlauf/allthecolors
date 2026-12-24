import { defineImageState } from "../define.ts";

export default defineImageState({
  id: "output-referred",
  order: 20,
  name: { standard: "output-referred", aces: "display-referred", ocio: "display-referred" },
  definition: "A picture colour-rendered for a specified real or virtual output device and viewing conditions.",
  picture: true,
  cite: [{ source: "iso22028_1", at: "3.33" }],
});
