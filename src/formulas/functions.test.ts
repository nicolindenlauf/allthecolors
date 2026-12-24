import { describe, expect, it } from "vitest";
import { functions } from "../library/families/functions.ts";
import { makeColour, spaceEncoding, withModel } from "../science/colour.ts";
import type { Vec3 } from "../science/linear.ts";
import { DEFAULT_LIBRARY, pipelineOf, TEST_FUNCTIONS } from "../science/test-displays.ts";
import { bindFunctions, compileFormula, compileFunction, describeFunction } from "./index.ts";

/** HSL on the working encoding of the SDR sRGB pipeline. */
const working = withModel(DEFAULT_LIBRARY.encodings["dwg-di"].encoding, "hsl");
const output = { encoding: spaceEncoding("srgb")!, choice: pipelineOf("sdr-srgb").output };
/** Colour n of a formula, run with the library's functions as they come and `more`. */
const run = (formula: string, seed: Vec3, count: number, more: string[] = []) =>
  compileFormula(formula, more.length ? bindFunctions([...Object.values(DEFAULT_LIBRARY.functions).map((f) => f.definition), ...more]) : TEST_FUNCTIONS).run({
    seeds: [makeColour(working, seed)],
    params: { N: count },
    working,
    output,
  });

/** bitrev as it was built in (JavaScript), to check the library's against. */
const bitrevJs = (n: number, b: number) => {
  let u = 0;
  for (let k = n, f = 1 / b; k > 0; k = Math.floor(k / b), f /= b) u += (k % b) * f;
  return u;
};

describe("the library's functions", () => {
  it("are written on one line, or as lines after their call", () => {
    const one = compileFunction("rotateHue(c, degrees) = withHue(c, hue(c) + degrees)");
    expect([one.name, one.params]).toEqual(["rotateHue", ["c", "degrees"]]);
    expect(one.tex).toContain("\\operatorname{rotateHue}");
    const lines = compileFunction("bitrev(n, base)\ndigits = 0:ceil(log(n + 1, base))\nsum(mod(floor(n ./ base .^ digits), base) ./ base .^ (digits + 1))");
    expect([lines.name, lines.params, lines.lines.length]).toEqual(["bitrev", ["n", "base"], 2]);
    expect(functions.autoName({ name: "", note: "", definition: "  bitrev( n,base )\n…" }, () => undefined)).toBe("bitrev(n,base)");
  });

  it("say what is wrong with them", () => {
    expect(() => compileFunction("")).toThrow(/Enter a function/);
    expect(() => compileFunction("2 + 2")).toThrow(/start with its name and arguments/);
    expect(() => compileFunction("f(x)")).toThrow(/give its value/);
    expect(() => compileFunction("f(x) = x\nx + 1")).toThrow(/no lines after it/);
    expect(() => compileFunction("sum(x) = x")).toThrow(/math.js's own/);
    expect(() => compileFunction("hue(c) = c")).toThrow(/built in/);
    expect(() => compileFunction("prev(x) = x")).toThrow(/taken/);
  });

  it("give bitrev as the built-in one did", () => {
    for (const base of [2, 3, 5]) for (let n = 0; n <= 300; n++) expect(TEST_FUNCTIONS.scope.bitrev(n, base)).toBeCloseTo(bitrevJs(n, base), 12);
  });

  it("call each other, as formulas call them", () => {
    const out = run("{}\ncomplement(seed)", [30, 80, 50], 1, ["complement(c) = rotateHue(c, 180)"]);
    out[0].coords.forEach((v, i) => expect(v).toBeCloseTo([210, 80, 50][i], 9));
  });

  it("are handed to map as math.js's own are: with only the arguments they take", () => {
    const [out] = run("{}\nrotateHue(seed, sum(map([1, 2, 3], double)))", [30, 80, 50], 1, ["double(x) = 2 x"]);
    expect(out.coords[0]).toBeCloseTo(42, 9);
  });

  it("are typeset as operators where formulas call them", () => {
    expect(compileFormula("{}\nrotateHue(seed, 30)", TEST_FUNCTIONS).tex).toContain("\\operatorname{rotateHue}");
  });

  it("leave a second of a name out, and say so on it", () => {
    const first = "twice(x) = 2 x";
    const second = "twice(x) = 3 x";
    const all = bindFunctions([first, second]);
    expect(all.scope.twice(2)).toBe(4);
    expect(all.each.map((e) => e.error === null)).toEqual([true, false]);
    expect(describeFunction(first, all).name).toBe("twice");
    expect(() => describeFunction(second, all)).toThrow(/another twice comes before it/);
  });

  it("fail where a broken one is called, and only there", () => {
    const all = bindFunctions(["# a note\nbroken(x) = x +", "fine(x) = x + 1"]);
    expect(all.scope.fine(1)).toBe(2);
    expect(() => all.scope.broken(1)).toThrow(/^broken\(\):/);
    expect(all.each[0]).toMatchObject({ name: "broken" });
    expect(all.each[0].error).not.toBeNull();
  });

  it("check how many arguments they get, and how deep they go", () => {
    const all = bindFunctions(["one(x) = x", "loop(x) = loop(x)", "down(k) = k <= 0 ? 0 : 1 + down(k - 1)"]);
    expect(() => all.scope.one(1, 2)).toThrow(/Too many arguments in function one \(expected: 1, actual: 2\)/);
    expect(() => all.scope.loop(1)).toThrow(/200 deep/);
    expect(all.scope.down(50)).toBe(50);
  });

  it("tell a formula's error where it comes from", () => {
    expect(() => compileFormula("{}\n# a note\nrotateHue(seed, )", TEST_FUNCTIONS)).toThrow(/^line 3, column \d+: Value expected$/);
    expect(() => run("{}\nrotateHue(seed, seed)", [0, 100, 50], 1)).toThrow(/^n = 0: rotateHue\(\): /);
    expect(() => run("{}\nrotateHue(1, 30)", [0, 100, 50], 1)).toThrow(/rotateHue\(\): hue\(\): expected a colour/);
  });
});
