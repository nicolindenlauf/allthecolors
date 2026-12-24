import { convert, isColour, type Colour } from "../../science/colour.ts";
import { hueForm, hueOf } from "../../science/hue.ts";
import { check } from "../check.ts";
import { defineFormulaFunction } from "./define.ts";

export default defineFormulaFunction({
  id: "hue",
  order: 20,
  name: { standard: "Hue" },
  definition:
    "A colour's hue in degrees, in its own colour model: the angle the model has, else its polar form's (RGB → HSL in its encoding, CIELAB → CIELCh, OKLab → OKLCh, …), or that of its two chroma axes, as CIELAB's is of a* and b* (ICtCp: atan2(Cp, Ct)). A grey has none: 0.",
  args: ["c"],
  tex: "\\operatorname{hue}\\left(${args[0]}\\right)",
  call: (_, c) => {
    const colour = check<Colour>("hue", c, isColour, "expected a colour");
    const form = hueForm(colour.encoding);
    return hueOf(form, convert(colour, form).coords);
  },
  cite: [{ source: "cie15", at: "CIELAB and CIELUV hue angles", secondHand: true }, { source: "css4Hsl" }],
});
