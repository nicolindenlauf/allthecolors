import { defineColourModel } from "../define.ts";
import { JZAZBZ } from "./jzazbz.ts";
import { hue, ownSpace } from "./rules.ts";

export default defineColourModel({
  id: "jzczhz",
  order: 140,
  name: { standard: "JzCzHz" },
  definition: "Jzazbz in polar form: lightness, chroma and hue angle.",
  channels: [{ id: "jz", name: "Jz", tex: "J_z", range: [0, 1] }, { id: "cz", name: "Cz", tex: "C_z", range: [0, 0.3] }, hue("hz", "hz", "h_z")],
  powerless: { where: "cz <= 0.0000026", grey: ["jz", 0, 0], cite: [{ source: "csshdr", at: "jzczhz(): powerless hue" }] },
  absolute: true,
  of: "xyz",
  chain: [...JZAZBZ, { polar: [1, 2] }],
  ...ownSpace("d65", [{ source: "jzazbz", secondHand: true }]),
  cite: [{ source: "jzazbz", secondHand: true }],
});
