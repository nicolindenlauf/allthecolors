import { isColour, type Colour } from "../../science/colour.ts";
import { deltaEitp } from "../../science/delta-e.ts";
import { check } from "../check.ts";
import { defineFormulaFunction } from "./define.ts";

export default defineFormulaFunction({
  id: "dE",
  order: 60,
  name: { standard: "Colour difference" },
  definition:
    "ΔE ITP between two colours (BT.2124), beside the working encoding's adopted white, as a view's ΔE ITP is beside its output's: 1 is about a just noticeable difference.",
  args: ["a", "b"],
  tex: "\\Delta E_{\\mathrm{ITP}}\\left(${args[0]},${args[1]}\\right)",
  call: ({ itp }, a, b) => deltaEitp(itp(check<Colour>("dE", a, isColour, "expected a colour")), itp(check<Colour>("dE", b, isColour, "expected a colour"))),
  cite: [{ source: "bt2124" }],
});
