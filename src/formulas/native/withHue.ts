import { convert, isColour, makeColour, type Colour } from "../../science/colour.ts";
import { atHue, hueForm } from "../../science/hue.ts";
import { check, isReal } from "../check.ts";
import { defineFormulaFunction } from "./define.ts";

export default defineFormulaFunction({
  id: "withHue",
  order: 30,
  name: { standard: "With hue" },
  definition:
    "The colour with its hue at the angle, the rest kept: in its polar form on its own space, or its two chroma axes turned, their length kept (ICtCp's Ct and Cp).",
  args: ["c", "degrees"],
  tex: "\\operatorname{withHue}\\left(${args[0]},${args[1]}\\right)",
  call: (_, c, degrees) => {
    const colour = check<Colour>("withHue", c, isColour, "expected a colour");
    const to = check<number>("withHue", degrees, isReal, "the hue is a number of degrees");
    const form = hueForm(colour.encoding);
    return makeColour(form, atHue(form, convert(colour, form).coords, to));
  },
  cite: [{ source: "cie15", at: "CIELAB and CIELUV hue angles", secondHand: true }, { source: "css4Hsl" }],
});
