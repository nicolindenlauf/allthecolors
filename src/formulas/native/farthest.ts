import { isColour, type Colour } from "../../science/colour.ts";
import { deltaEab } from "../../science/delta-e.ts";
import { check, isList } from "../check.ts";
import { defineFormulaFunction } from "./define.ts";

/** How far each colour of a pool is from the nearest earlier one, kept as the earlier ones grow. */
const states = new WeakMap<object, { seen: Colour[]; nearest: Float64Array }>();

export default defineFormulaFunction({
  id: "farthest",
  order: 50,
  name: { standard: "Farthest colour" },
  definition:
    "The pool colour whose nearest earlier colour is farthest away (the first where several are): Glasbey et al.'s sequential search, every colour measured as the view's display shows it, in CIELAB on D50 (ΔE*ab), as theirs is. Kept up to date as prev grows.",
  args: ["pool", "prev"],
  tex: "\\operatorname*{arg\\,max}_{c\\,\\in\\,${args[0]}}\\;\\min_{p\\,\\in\\,${args[1]}}\\Delta E^{*}_{ab}(c,p)",
  call: ({ shown }, pool, prev) => {
    const list = check<Colour[]>("farthest", pool, isList, "the pool must be a non-empty list");
    const seen = check<Colour[]>("farthest", prev, isList, "needs at least one earlier colour (n ≥ 1)");
    let state = states.get(list);
    if (state === undefined) list.forEach((c) => check("farthest", c, isColour, "the pool must hold colours"));
    if (state === undefined || state.seen.length > seen.length || state.seen.some((c, i) => c !== seen[i])) {
      state = { seen: [], nearest: new Float64Array(list.length).fill(Infinity) };
      states.set(list, state);
    }
    const { nearest } = state;
    for (let i = state.seen.length; i < seen.length; i++) {
      const p = shown(check<Colour>("farthest", seen[i], isColour, "prev must hold colours"));
      list.forEach((c, j) => (nearest[j] = Math.min(nearest[j], deltaEab(shown(c), p))));
      state.seen.push(seen[i]);
    }
    let best = 0;
    for (let j = 1; j < list.length; j++) if (nearest[j] > nearest[best]) best = j;
    return list[best];
  },
  cite: [{ source: "glasbey2007", at: "eq. 3, annex 1" }],
});
