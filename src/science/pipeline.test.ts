import { describe, expect, it } from "vitest";
import { compileFormula, declarationOf } from "../formulas/index.ts";
import { conversionOf, makeColour, seedFromText } from "./colour.ts";
import { choose, encode, failing, fromPreset, STEP_IDS, validate, type Encoding, type HopChoice } from "./encodings/index.ts";
import { xyToXYZ, type Vec3 } from "./linear.ts";
import * as stages from "./pipeline.ts";
import { pipelineOf, TEST_FUNCTIONS, TEST_LIBRARY as library } from "./test-displays.ts";
import { viewInputs } from "../library/families/views.ts";

const encodingOf = (id: string): Encoding => library.encodings[id].encoding;
/** Your display's conversion, as the library comes. */
const ON_DISPLAY = library.conversions["relative-clip"].choice;
/** Colours in one encoding, given as seeds' text. */
const given = (...texts: string[]): stages.Image => {
  const seeds = texts.map((text) => seedFromText(text)!);
  return { encoding: seeds[0].encoding, coords: seeds.map((seed) => seed.coords) };
};
/** Light of D65 (cd/m²). */
const white = (nits: number): Vec3 => xyToXYZ([0.3127, 0.329], nits);
const moved = (stage: stages.Stage) => stages.movesOf(stage).map(({ mover }) => mover);

/** A view's stages, its seeds grey unless given, its output then converted for your display. */
const runView = (generatorId: string, pipelineId: string, outputId: string, displayId = "srgb-monitor", seeds?: stages.Image) => {
  const g = library.generators[generatorId];
  const { working, input, output } = pipelineOf(pipelineId);
  const out = encodingOf(outputId);
  const compiled = compileFormula(g.formula, TEST_FUNCTIONS);
  const s0 = seeds ?? stages.seedsStage({}, working, compiled.declaration);
  const s1 = stages.intoWorking(s0, working, input);
  const s2 = stages.runPalette(compiled, g.requires, s1, {}, working, { encoding: out, choice: output });
  const s3 = stages.intoOutput(s2, output, out);
  const s4 = stages.displayStage(s3, encodingOf(displayId), ON_DISPLAY);
  return { s0, s1, s2, s3, s4, de: stages.deltas(s2, s3), declaration: compiled.declaration };
};

describe("every built-in generator", () => {
  for (const g of Object.keys(library.generators))
    // The library need not come with a pipeline for each (it comes with standards'): the tests have one.
    it(`${g} runs through each pipeline the tests have whose working encoding its rules allow, one at least, and every step of it can be drawn`, () => {
      const fitting = Object.keys(library.pipelines).filter((p) => failing(pipelineOf(p).working, library.generators[g].requires).length === 0);
      expect(fitting).not.toEqual([]);
      for (const p of fitting) {
        const r = runView(g, p, "hdr-oled");
        expect(r.s3.coords).toHaveLength(r.declaration.params.find((param) => param.name === "N")!.default as number);
        for (const v of [...stages.lightsOf(r.s3).flat(), ...r.de.each]) expect(Number.isFinite(v), p).toBe(true);
        const steps = [r.s1, r.s3].flatMap((stage) => STEP_IDS.map((step) => stages.stepView(stage, step)!));
        for (const { seenIn, traces, label } of steps) {
          expect(validate(seenIn).valid, `${p}: ${label}`).toBe(true);
          const draw = stages.drawerOf(seenIn, { encoding: encodingOf("hdr-oled"), choice: ON_DISPLAY });
          for (const { light } of traces) for (const v of draw(light)!.pq) expect(Number.isFinite(v), `${p}: ${label}`).toBe(true);
        }
      }
    }, 30000);
});

it("Glasbey et al.'s sequential search picks their first five colours from white on an sRGB display (their table 2)", () => {
  const codes = runView("glasbey", "sdr-srgb", "srgb", undefined, given("white"))
    .s3.coords.slice(0, 5)
    .map((c) => c.map((v) => Math.round(v * 255)));
  expect(codes).toEqual([
    [255, 255, 255],
    [0, 0, 255],
    [255, 0, 0],
    [0, 255, 0],
    [0, 0, 51],
  ]);
});

it("turns a colour's hue the same in a space's polar form and its rectangular one: Ihaka's tetrad (his figure 6), and a drop in OKLab", () => {
  const run = (generator: string, id: string, seed: string, N: number) => {
    const working = encodingOf(id);
    const { formula } = library.generators[generator];
    const { encoding, coords } = given(seed);
    return compileFormula(formula, TEST_FUNCTIONS).run({
      seeds: [makeColour(encoding, coords[0])],
      params: { N, drop: 0.18 },
      working,
      output: { encoding: working, choice: ON_DISPLAY },
    });
  };
  const hues = run("equal-spacing", "lchuv-scene", "lchuv 85 35 30", 4).map(({ coords }) => coords);
  [30, 120, 210, 300].forEach((h, i) => [85, 35, h].forEach((v, k) => expect(hues[i][k]).toBeCloseTo(v, 9)));
  const [polar, flat] = ["css-oklch", "css-oklab"].map((id) => run("golden-two-levels", id, "oklch 0.7 0.08 20", 5).map(({ coords }) => coords));
  polar.forEach(([l, c, h], i) => {
    expect(l).toBeCloseTo(i % 2 === 0 ? 0.7 : 0.52, 9);
    const at = (h * Math.PI) / 180;
    [l, c * Math.cos(at), c * Math.sin(at)].forEach((v, k) => expect(flat[i][k]).toBeCloseTo(v, 9));
  });
});

it("farthest() measures as the display shows: an 18 % grey is nearer black than white in CIELAB", () => {
  const bt709 = encodingOf("bt709");
  const grey = encode(bt709, white(18));
  const [picked] = compileFormula('{"seeds": {"black": null, "white": null, "grey": null}}\nfarthest([black, white], [grey])').run({
    seeds: [[0, 0, 0], [1, 1, 1], grey].map((coords) => makeColour(bt709, coords)),
    params: { N: 1 },
    working: bt709,
    output: { encoding: bt709, choice: pipelineOf("sdr-rec709").output },
  });
  expect(picked.coords).toEqual([1, 1, 1]);
});

it("a palette says how many of its grid's colours come out as others, and nothing where none does", () => {
  // BT.2408's EETF gives nothing darker than the display's black, the compression after it makes saturated colours lighter.
  const { working, output } = pipelineOf("bt2408");
  const compiled = compileFormula('{"params": {"N": 3}}\ngrid(11)[n + 1]', TEST_FUNCTIONS);
  const seeds = stages.seedsStage({}, working, compiled.declaration);
  const notes = (gamutMapping: string) =>
    stages.runPalette(compiled, [], seeds, { N: 3 }, working, { encoding: encodingOf("srgb"), choice: { ...output, gamutMapping } }).notes;
  expect(notes("rgc")).toEqual([expect.stringMatching(/^grid\(11\): \d+ of its 1331 colours come out as others, by up to ΔE ITP /)]);
  expect(notes("clip")).toBeUndefined();
});

it("a seed left unset is neutral grey: an 18 % grey card under the adopted white, as each standard gives it", () => {
  const grey = (id: string) => stages.seedsStage({}, encodingOf(id), declarationOf("{}\nseed")).coords[0][0];
  expect(grey("dwg-di")).toBeCloseTo(0.336043, 6);
  // BT.2408, table 1: 38 % PQ and HLG, a scene's ICtCp on HLG too.
  for (const id of ["bt2100-pq", "bt2100-hlg", "ictcp-hlg-scene"]) expect(grey(id), id).toBeCloseTo(0.38, 2);
  // BT.709's OETF of 0.18, on its 10-bit codes; sRGB's 0.461 (CIPA DC-004 5.2) on its 8-bit ones.
  expect(Math.round(grey("bt709") * 876)).toBe(Math.round((1.099 * 0.18 ** 0.45 - 0.099) * 876));
  expect(Math.round(grey("srgb") * 255)).toBe(Math.round(0.461 * 255));
});

it("every stage's numbers are ones its encoding stores", () => {
  const compiled = compileFormula('{"params": {"N": 1}}\nseed', TEST_FUNCTIONS);
  const pq = encodingOf("bt2100-pq");
  const seeds = stages.seedsStage({ seed: [0.4, 0.4, 0.4] }, pq, compiled.declaration);
  const { input, output } = pipelineOf("bt2408");
  const palette = stages.runPalette(compiled, [], stages.intoWorking(seeds, pq, input), { N: 1 }, pq, { encoding: pq, choice: output });
  for (const { coords } of [seeds, palette]) coords[0].forEach((v) => expect(v).toBeCloseTo(350 / 876, 12));
  // A number standing for more light than there are numbers for is no colour, and says so.
  expect(() => stages.seedsStage({ seed: [900, 0, 0] }, encodingOf("arri-logc3"), compiled.declaration)).toThrow(
    /The seed seed .* more light than can be calculated with/,
  );
});

it("a step before the adaptation can be drawn where its light is on another white than its colour model's (OKLab's D65, DCI P3's)", () => {
  const stage = stages.intoOutput({ encoding: encodingOf("css-oklab"), coords: [[0.6, 0, 0]] }, ON_DISPLAY, encodingOf("dci-p3"));
  for (const step of STEP_IDS) expect(validate(stages.stepView(stage, step)!.seenIn).valid, step).toBe(true);
});

it("a stage stops at what breaks a rule, saying which and what to change, before any colour", () => {
  expect(() => runView("equal-spacing", "sdr-srgb", "srgb")).toThrow(
    /^The working encoding \(.*\) isn't one the generator works in: .*\. Change the working encoding: /,
  );
  expect(() => runView("glasbey", "hdr-pq-1000-dwg", "acescg")).toThrow(/can't be made: BT.2408 EETF: .*reference medium/);
  // Jzazbz on BT.709 primaries: chosen against the lock Jzazbz brings, kept, flagged.
  const conflict = choose(choose(encodingOf("srgb"), "colourModel", "jzazbz"), "primaries", "bt709");
  expect(() => stages.seedsStage({}, conflict, declarationOf("{}\nseed"))).toThrow(/seeds' encoding.*isn't valid: Jzazbz is a colour space of its own/);
  // A seed of more numbers than its encoding takes stops the view too.
  const inputs = viewInputs({ ...library.views["0"], own: { seeds: { seed: [1, 2, 3, 4] }, params: {} } }, library.pipelines.aces2, library)!;
  expect(stages.viewHalts(inputs).map(({ text, about }) => [text, about])).toEqual([[expect.stringMatching(/takes 3 numbers \(R, G, B\)/), "seedsIn"]]);
});

it("ACES 2.0 renders up to an sRGB output's white, not past it into the encoding's end", () => {
  const { s3 } = runView("exposure-ladder", "aces2", "srgb");
  const top = Math.max(...stages.lightsOf(s3).map((light) => light[1]));
  expect(top).toBeGreaterThan(40);
  expect(top).toBeLessThanOrEqual(80);
  expect(moved(s3)).toContain("toneMapping");
  expect(moved(s3)).not.toContain("stored");
});

describe("your display", () => {
  const PQ = encodingOf("bt2100-pq");
  const drawn = (from: Encoding, light: Vec3, choice: Partial<HopChoice> = {}, on = "srgb-monitor") =>
    stages.drawerOf(from, { encoding: encodingOf(on), choice: { ...ON_DISPLAY, appearance: "colorimetric", ...choice } })(light)!;

  it("changes only what it is sent, and is sent the output as it is where that is its own encoding", () => {
    const own = runView("glasbey", "aces2", "hdr-oled", "hdr-oled", given("white"));
    const srgb = runView("glasbey", "aces2", "hdr-oled", "srgb-monitor", given("white"));
    expect(srgb.s3).toEqual(own.s3);
    expect(own.s4.coords).toEqual(own.s3.coords);
    expect(moved(own.s4)).toEqual([]);
    expect(srgb.s4.coords).not.toEqual(own.s4.coords);
  });

  it("puts the white of what is drawn at its own, and hands its own to the browser at 203 cd/m², its black as none", () => {
    const { shown, nominal } = drawn(encodingOf("srgb"), white(80));
    expect(shown[1]).toBeCloseTo(100, 4);
    expect(nominal[1]).toBeCloseTo(203, 4);
    expect(drawn(PQ, [0, 0, 0]).nominal[1]).toBeCloseTo(0, 9);
  });

  it("draws by the display conversion's operators, and says how far they moved a colour", () => {
    const clipped = drawn(PQ, white(1000), { toneMapping: "absolute" });
    expect(clipped.shown[1]).toBeCloseTo(100, 6);
    expect(clipped.moved()).toBeGreaterThan(100);
    expect(drawn(PQ, white(600), { toneMapping: "eetf" }).shown[1]).toBeLessThan(100);
    expect(drawn(PQ, white(50), { toneMapping: "relative" }).moved()).toBeLessThan(1);
    // PQ's 1000 cd/m² peak at the OLED's 150 cd/m² SDR white arrives within its 1000.
    const eetf: HopChoice = { ...ON_DISPLAY, appearance: "colorimetric", toneMapping: "eetf" };
    expect(conversionOf("display", PQ, encodingOf("hdr-oled"), eetf).steps.toneMapping.label).toMatch(/nothing to compress/);
  });

  it("can't draw where its encoding isn't valid, and says why; nor light that is no number", () => {
    const broken = choose(choose(fromPreset("srgb"), "colourModel", "jzazbz"), "primaries", "bt709");
    expect(() => stages.drawerOf(PQ, { encoding: broken, choice: ON_DISPLAY })).toThrow(/isn't valid/);
    expect(stages.drawerOf(PQ, { encoding: encodingOf("srgb"), choice: ON_DISPLAY })([Infinity, 1, 1])).toBeNull();
  });
});
