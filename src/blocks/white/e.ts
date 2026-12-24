import { defineWhite } from "../define.ts";

export default defineWhite({
  id: "e",
  order: 50,
  name: { standard: "E (equal energy)" },
  short: "E",
  definition: "CIE illuminant E, of equal energy at every wavelength: X = Y = Z. The white of CIE XYZ's own primaries, so of equal X′Y′Z′ in digital cinema.",
  xy: [1 / 3, 1 / 3],
  cite: [{ source: "cie15", secondHand: true }],
});
