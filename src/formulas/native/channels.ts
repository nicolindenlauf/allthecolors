import { convert, isColour, type Colour } from "../../science/colour.ts";
import { check } from "../check.ts";
import { defineFormulaFunction } from "./define.ts";

export default defineFormulaFunction({
  id: "channels",
  order: 10,
  name: { standard: "Channels" },
  definition: "A colour's numbers in the working encoding, the one the formula works in.",
  args: ["c"],
  tex: "\\operatorname{channels}\\left(${args[0]}\\right)",
  call: ({ working }, c) => [...convert(check<Colour>("channels", c, isColour, "expected a colour"), working).coords],
  cite: [{ source: "iso22028_1", at: "3.14 (colour space encoding)" }],
});
