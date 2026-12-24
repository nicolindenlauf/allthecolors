import { describe, expect, it } from "vitest";
import { byName } from "../library/families.ts";
import {
  conversionOf,
  convert,
  encodingOn,
  makeColour,
  reencode,
  sameEncoding,
  seedFromText,
  spaceEncoding,
  withModel,
  type Colour,
} from "../science/colour.ts";
import { decode, encode, figuresOf, type Encoding } from "../science/encodings/index.ts";
import { mulVec, onWhite, rgbToXyz, type Vec3 } from "../science/linear.ts";
import { deltas } from "../science/pipeline.ts";
import { DEFAULT_LIBRARY, HDR_OLED, pipelineOf, TEST_FUNCTIONS } from "../science/test-displays.ts";
import { compileFormula, declarationOf } from "./index.ts";
import type { ViewOutput } from "./native/define.ts";

const SRGB = spaceEncoding("srgb")!;
const P3 = spaceEncoding("display-p3")!;
/** A library pipeline's working encoding, and its output conversion to an encoding. */
const workingOf = (pipeline: string): Encoding => pipelineOf(pipeline).working;
const outputOf = (pipeline: string, encoding: Encoding): ViewOutput => ({ encoding, choice: pipelineOf(pipeline).output });
const DWG = workingOf("sdr-srgb");
const TO_SRGB = outputOf("sdr-srgb", SRGB);
/** A colour of text, the same look in an encoding (as the input conversion brings a seed in). */
const colourIn = (text: string, e: Encoding): Colour => {
  const s = reencode(seedFromText(text)!, e);
  return makeColour(s.encoding, s.coords);
};
const apart = (a: number, b: number) => Math.min((((a - b) % 360) + 360) % 360, 360 - ((((a - b) % 360) + 360) % 360));

/** grid(k)'s colours as the output conversion sends them to the display (unquantised). */
const gridSent = (k: number, working: Encoding, output: ViewOutput) => {
  const colours = compileFormula(`{}\ngrid(${k})[n + 1]`).run({ seeds: [colourIn("oklch 0.5 0.1 0", working)], params: { N: k ** 3 }, working, output });
  const sent = conversionOf("output", working, output.encoding, output.choice, false);
  return colours.map((c) => sent.go(c.coords));
};
/** A cube's corners, k a side, in grid(k)'s order. */
const cube = (steps: number[]) => steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => [r, g, b])));

describe("grid(k)", () => {
  it("is an sRGB display's code values, sent relative to its white: k a side, evenly spaced from black to its white", () => {
    const expected = cube([0, 0.5, 1]);
    gridSent(3, DWG, TO_SRGB).forEach((coords, i) => coords.forEach((v, c) => expect(v).toBeCloseTo(expected[i][c], 6)));
  });
  it("is every code of it through BT.2408's EETF too, whose inverse leaves the working primaries near black", () => {
    const expected = cube(Array.from({ length: 16 }, (_, i) => i / 15));
    gridSent(16, workingOf("bt2408"), outputOf("bt2408", SRGB)).forEach((coords, i) => coords.forEach((v, c) => expect(v).toBeCloseTo(expected[i][c], 6)));
  });
  it.each(["bt2407", "rgc"])("is every code of it through a gamut mapping that moves colours inside the gamut too (%s)", (gamutMapping) => {
    const { encoding, choice } = outputOf("bt2408", SRGB);
    const expected = cube(Array.from({ length: 6 }, (_, i) => i / 5));
    const sent = gridSent(6, workingOf("bt2408"), { encoding, choice: { ...choice, toneMapping: "relative", gamutMapping } });
    sent.forEach((coords, i) => coords.forEach((v, c) => expect(v).toBeCloseTo(expected[i][c], 6)));
  });
  it("reaches an HDR display's peak on the primaries it shows (a P3 panel in BT.2100 PQ, as its container carries them), evenly in its signal, whatever peak the output conversion maps from", () => {
    const p = pipelineOf("hdr-pq-1000-dwg");
    const output = { encoding: HDR_OLED, choice: { ...p.output, params: { ...p.output.params, scenePeak: 4000 } } };
    const { medium, gamut } = figuresOf(HDR_OLED);
    const toXyz = rgbToXyz(onWhite(gamut!, medium.whitePoint));
    const light = (steps: number[]) => cube(steps).map((rgb) => mulVec(toXyz, rgb as Vec3));
    const [top] = encode(HDR_OLED, light([medium.white])[0]);
    const half = decode(HDR_OLED, [top / 2, top / 2, top / 2])[1];
    // Its black is the medium's, not none.
    const expected = light([medium.black, half, medium.white]);
    gridSent(3, workingOf("hdr-pq-1000-dwg"), output).forEach((coords, i) =>
      decode(HDR_OLED, coords).forEach((v, c) => expect(Math.abs(v - expected[i][c]) / medium.white).toBeLessThan(1e-5)),
    );
  });
  it("gives its colours in the working encoding, as its seeds: hue() reads its own model", () => {
    const working = workingOf("sdr-oklch");
    const f = compileFormula("{}\nx = grid(3)[22]\n[hue(x), channels(x)[3], 0]");
    const [c] = f.run({ seeds: [colourIn("oklch 0.6 0.1 40", working)], params: { N: 1 }, working, output: outputOf("sdr-oklch", SRGB) });
    expect(c.coords[0]).toBeCloseTo(c.coords[1], 6);
  });
});

describe("dE", () => {
  it("is a view's ΔE ITP of the pair in the working encoding, at its adopted white: black where the view puts it, on a scene", () => {
    const working = workingOf("aces2");
    const f = compileFormula("{}\nb = withHue(seed, 200)\nn == 0 ? seed : (n == 1 ? b : [dE(seed, b), 0, 0])");
    const [a, b, d] = f.run({ seeds: [colourIn("oklch 0.05 0.02 40", working)], params: { N: 3 }, working, output: outputOf("aces2", HDR_OLED) });
    const image = (c: Colour) => ({ encoding: working, coords: [c.coords] });
    expect(d.coords[0]).toBeCloseTo(deltas(image(a), image(b)).each[0], 9);
  });
});

describe("seeds", () => {
  it("are numbers in an encoding, read from text", () => {
    const hsl = seedFromText("hsl 0 100 50")!;
    expect([sameEncoding(hsl.encoding, encodingOn("hsl")!), hsl.coords]).toEqual([true, [0, 100, 50]]);
    const p3 = seedFromText("rgb display-p3 1 0 0")!;
    expect([sameEncoding(p3.encoding, P3), p3.coords]).toEqual([true, [1, 0, 0]]);
    expect(seedFromText("oklch 0.7 0.15 30")!.encoding.colourModel).toBe("oklch");
    expect(seedFromText("ictcp 0.5 0.1 -0.05")!.coords).toEqual([0.5, 0.1, -0.05]);
  });
  it("take any colour's CSS in, in its own colour model where the app has it, as relative or absolute as it was", () => {
    const read = (text: string) => {
      const s = seedFromText(text)!;
      return [s.encoding.colourModel, s.encoding.primaries, s.encoding.transferFunction, s.coords];
    };
    expect(read("hsl(0 100% 50%)")).toEqual(["hsl", "bt709", "srgb", [0, 100, 50]]);
    expect(read("#ff0000")).toEqual(["rgb", "bt709", "srgb", [1, 0, 0]]);
    expect(read("color(display-p3 1 0 0)")).toEqual(["rgb", "p3", "srgb", [1, 0, 0]]);
    expect(read("color(rec2100-pq 0.58 0.58 0.58)")).toEqual(["rgb", "bt2020", "pq", [0.58, 0.58, 0.58]]);
    expect(read("color(xyz-d50 0.3 0.4 0.2)")).toEqual(["xyz", "none", "linear", [0.3, 0.4, 0.2]]);
    // A space CSS Color 4 hasn't (Color.js's own): OKLCh, the same light.
    expect(seedFromText("color(--rec2020-linear 0.3 0.4 0.2)")!.encoding.colourModel).toBe("oklch");
    expect(seedFromText("no colour")).toBeNull();
  });
});

describe("a formula works on the working encoding's numbers", () => {
  const run = (formula: string, seed: Vec3, working: Encoding, count = 3) =>
    compileFormula(formula, TEST_FUNCTIONS).run({ seeds: [makeColour(working, seed)], params: { N: count }, working, output: TO_SRGB });
  // Hues as HSL on the working encoding (the polar form rotateHue turns RGB in).
  const hues = (formula: string) => run(formula, [0.6, 0.3, 0.2], DWG).map((c) => convert(c, withModel(DWG, "hsl")).coords[0]);
  const golden = "{}\nrotateHue(seed, n * 360 / phi^2)";
  const step = 360 / 1.618033988749895 ** 2;

  it("gives colour n in it, turning an RGB one's hue as HSL on its own primaries", () => {
    const out = run(golden, [0.6, 0.3, 0.2], DWG);
    for (const c of out) expect(sameEncoding(c.encoding, DWG)).toBe(true);
    const [h0, h1, h2] = hues(golden);
    expect(apart(h1, h0 + step)).toBeCloseTo(0, 6);
    expect(apart(h2, h0 + 2 * step)).toBeCloseTo(0, 6);
    // Display P3's red turned a third: its green.
    run("{}\nrotateHue(seed, 120)", [1, 0, 0], P3, 2)[1].coords.forEach((v, i) => expect(v).toBeCloseTo([0, 1, 0][i], 9));
  });
  it("turns ICtCp in its Ct–Cp plane, keeping I and the chroma", () => {
    const [, turned] = run("{}\nrotateHue(seed, 90)", [0.5, 0.1, 0], workingOf("hdr-ictcp-hlg"), 2);
    turned.coords.forEach((v, k) => expect(v).toBeCloseTo([0.5, 0, 0.1][k], 9));
  });
  it("chains from the colour before as from the seed", () => {
    const chained = hues("{}\nn == 0 ? seed : rotateHue(prev[end], 360 / phi^2)");
    hues(golden).forEach((h, i) => expect(apart(h, chained[i])).toBeCloseTo(0, 6));
  });
  it("runs its lines in their order for each colour, a line giving the same for every colour once", () => {
    const [h0] = hues("{}\nseed");
    // k is 10 where h is worked out, whatever a line after it sets; g reads f, which reads n.
    hues("{}\nk = 10\nh = n * k\nk = 20\nrotateHue(seed, h)").forEach((h, n) => expect(apart(h, h0 + 10 * n)).toBeCloseTo(0, 6));
    hues("{}\nf(x) = x * n\ng = f(2)\nrotateHue(seed, g)").forEach((h, n) => expect(apart(h, h0 + 2 * n)).toBeCloseTo(0, 6));
    // The first colour's a reads the parameter, the next ones what the line after it left.
    const later = hues('{"params": {"k": 1}}\na = k\nk = 5\nrotateHue(seed, 10 * a)');
    later.forEach((h, n) => expect(apart(h, h0 + (n === 0 ? 10 : 50))).toBeCloseTo(0, 6));
    // Run once, its error names no colour; its line is the text's.
    expect(() => run("{}\n# a note\nk = missing\nseed", [0.6, 0.3, 0.2], DWG)).toThrow(/^line 3, Undefined symbol missing$/);
  });
});

describe("a declaration", () => {
  it("names the seeds and parameters, with what each is for; what the formula is and needs are its generator's", () => {
    const d = declarationOf(`{
      "seeds": {"from": "Where it starts.", "to": "Where it ends.", "plain": null},
      "params": {"k": {"value": 2, "min": 0, "note": "How far."}, "ease": {"value": [[0, 0], [1, 1]], "note": "How the steps are spaced."}, "bare": 1}
    }
    from`);
    expect(d.seeds).toEqual([
      { name: "from", note: "Where it starts." },
      { name: "to", note: "Where it ends." },
      { name: "plain", note: null },
    ]);
    expect(d.params.map((p) => [p.name, p.kind, p.note])).toEqual([
      ["k", "number", "How far."],
      ["ease", "curve", "How the steps are spaced."],
      ["bare", "number", null],
      ["N", "number", expect.stringMatching(/^How many colours/)],
    ]);
    expect(declarationOf("{}\nseed").seeds).toEqual([{ name: "seed", note: null }]);
    expect(() => declarationOf('{"note": "What it is."}\nseed')).toThrow(/not "note" \(what it is: the generator's note\)/);
    expect(() => declarationOf('{"in": {"colourModel": "oklch"}}\nseed')).toThrow(/not "in" \(what it needs of the working encoding: the generator's rules\)/);
  });
  it("is the formula's first statement as math.js reads it: after comments and blank lines, on lines of its own", () => {
    expect(declarationOf('# it\'s a note\n\n{"params": {"k": 2}}\nseed').params[0]).toMatchObject({ name: "k", default: 2 });
    expect(() => declarationOf("{} [l, c, h]")).toThrow(/on lines of its own/);
  });
  it("gives each parameter a value within its range", () => {
    expect(() => declarationOf('{"params": {"k": {"value": 5, "max": 3}}}\nseed')).toThrow(/the parameter "k": its value 5 is above its "max" 3$/);
    expect(() => declarationOf('{"params": {"k": {"value": 1, "min": 3, "max": 2}}}\nseed')).toThrow(/its "min" 3 is above its "max" 2/);
    expect(() => declarationOf('{"params": {"N": {"value": 100}}}\nseed')).toThrow(/its value 100 is above its "max" 64 \(where it gives none\)/);
  });
});

describe("N, how many colours", () => {
  it("is a parameter of every formula, 9 unless it declares its own default and range, a whole number", () => {
    const declares = (text: string) => declarationOf(`${text}\nseed`);
    expect(declares("{}").params.at(-1)).toMatchObject({ name: "N", default: 9, min: 1, max: 64, step: 1, whole: true });
    const own = declares('{"params": {"N": {"value": 12, "max": 32}}}');
    expect(own.params.at(-1)).toMatchObject({ name: "N", default: 12, min: 1, max: 32, step: 1, whole: true });
    expect(
      compileFormula('{"params": {"N": 12}}\nseed').run({ seeds: [makeColour(DWG, [0.5, 0.2, 0.1])], params: {}, working: DWG, output: TO_SRGB }),
    ).toHaveLength(12);
    expect(() => declares('{"params": {"N": 2.5}}')).toThrow(/whole number/);
  });
});

describe("the generators", () => {
  it("are listed by name, numbers by their value", () => {
    const names = ["Bit reversal, base 10", "Bit reversal, base 2", "blend", "Équal"];
    expect(byName(names.map((name) => ({ name }))).map(({ name }) => names.indexOf(name))).toEqual([1, 0, 2, 3]);
  });
  it("reverse n's digits in any base: in 2 and 3 as the reference's two did", () => {
    const bitrev = DEFAULT_LIBRARY.generators["bitrev-2"].formula;
    const seed = makeColour(DWG, [0.6, 0.3, 0.2]);
    const hues = (formula: string, params: Record<string, number>) =>
      compileFormula(formula, TEST_FUNCTIONS)
        .run({ seeds: [seed], params: { ...params, N: 9 }, working: DWG, output: TO_SRGB })
        .map((c) => convert(c, withModel(DWG, "hsl")).coords[0]);
    for (const base of [2, 3]) {
      const fixed = hues(`{}\nrotateHue(seed, bitrev(n, ${base}) * 360)`, {});
      hues(bitrev, { base }).forEach((h, i) => expect(apart(h, fixed[i])).toBeCloseTo(0, 6));
    }
    // A base typed as no whole number, or under 2: rounded, at least 2.
    expect(hues(bitrev, { base: 2.4 })).toEqual(hues(bitrev, { base: 2 }));
    expect(hues(bitrev, { base: 1 })).toEqual(hues(bitrev, { base: 2 }));
  });
});
