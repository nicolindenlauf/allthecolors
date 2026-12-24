import { describe, expect, it } from "vitest";
import { compileFormula } from "../formulas/index.ts";
import { startOf } from "../library/schema.ts";
import { encodingOn, seedFromText } from "../science/colour.ts";
import { encode, failing, fromPreset, turn, type Encoding } from "../science/encodings/index.ts";
import { xyOf, type Vec3, type Xy } from "../science/linear.ts";
import * as stages from "../science/pipeline.ts";
import { pipelineOf, TEST_FUNCTIONS, TEST_LIBRARY as library } from "../science/test-displays.ts";
import chromaticityDiagram from "./chromaticity/index.ts";
import type { Diagram, DiagramInput } from "./define.ts";
import { brightestIn, labelOf, palettePeak, primariesName, rgbOn, volumeOf, type Volume } from "./output.ts";
import volumeDiagram, { solidName } from "./volume/index.ts";
import wheelDiagram, { RING_STEPS, ringOf, type Wheel } from "./wheel/index.ts";

const encodingOf = (id: string): Encoding => library.encodings[id].encoding;
/** What a view's diagrams are made from: its seeds given as text (one encoding for them all), grey unless given. */
const view = (generatorId: string, pipelineId: string, outputId: string, ...seeds: string[]): DiagramInput => {
  const g = library.generators[generatorId];
  const { working, input, output } = pipelineOf(pipelineId);
  const out = encodingOf(outputId);
  const compiled = compileFormula(g.formula, TEST_FUNCTIONS);
  const given = seeds.map((text) => seedFromText(text)!);
  const entered: stages.Image =
    given.length === 0 ? stages.seedsStage({}, working, compiled.declaration) : { encoding: given[0].encoding, coords: given.map((seed) => seed.coords) };
  const palette = stages.runPalette(compiled, g.requires, stages.intoWorking(entered, working, input), {}, working, { encoding: out, choice: output });
  return { input: entered.encoding, working, shown: stages.intoOutput(palette, output, out) };
};
/** A diagram as the sheet works it out, its settings as they start but for those given. */
const drawn = <View>(diagram: Diagram<View>, from: DiagramInput, settings: Record<string, unknown> = {}) =>
  diagram.of(from, { ...Object.fromEntries(diagram.settings.map((s) => [s.id, startOf(s)])), ...settings });
const outputRing = (wheel: Wheel) => wheel.rings.find(({ roles }) => roles.includes("output"))!.of;
/** How much of each channel of a volume's gamut is in light, 0 its black, 1 its ceiling. */
const channelsIn = (volume: Volume, light: Vec3) => rgbOn(volume.solids[0]).go(light);
const D65: Xy = [0.3127, 0.329];

for (const generator of Object.keys(library.generators))
  it(`every diagram draws ${generator} through each pipeline it works in, to the HDR OLED`, () => {
    for (const p of Object.keys(library.pipelines).filter((p) => failing(pipelineOf(p).working, library.generators[generator].requires).length === 0)) {
      const from = view(generator, p, "hdr-oled");
      const [wheel, chroma, volume] = [drawn(wheelDiagram, from), drawn(chromaticityDiagram, from), drawn(volumeDiagram, from)];
      for (const { marks } of [wheel, chroma, volume]) expect(marks).toHaveLength(from.shown.coords.length);
      for (const { of } of wheel.rings) for (const xy of of.ring) expect(xy.every(Number.isFinite), p).toBe(true);
      for (const { hue } of wheel.marks) expect(hue === null || (hue >= 0 && hue < 360)).toBe(true);
      for (const { xy } of chroma.marks) expect(xy !== null && xy[0] > 0 && xy[1] > 0 && xy[0] + xy[1] < 1, p).toBe(true);
    }
  }, 30000);

it("the diagrams show each encoding the view is in, one drawing for those that look the same, the input's first", () => {
  // Seeds in sRGB, DaVinci Wide Gamut working, out to the HDR OLED: three, the OLED's container too.
  const from = view("glasbey", "sdr-srgb", "hdr-oled", "rgb srgb 0.8 0.3 0.1");
  const chroma = drawn(chromaticityDiagram, from);
  expect(chroma.gamuts.map(({ roles, of }) => labelOf(roles, primariesName(of)))).toEqual(["input (BT.709)", "working (DaVinci Wide Gamut)", "output (P3)"]);
  expect(primariesName(chroma.container!)).toBe("BT.2020");
  const solids = drawn(volumeDiagram, view("glasbey", "sdr-srgb", "hdr-oled"));
  expect(solids.solids.map(({ roles, of }) => [labelOf(roles, solidName(of)), of.ceiling])).toEqual([
    ["input, working (DaVinci Wide Gamut, to its diffuse white, 100 cd/m²)", 100],
    ["output (P3)", 1000],
  ]);
  expect(solids.container?.ceiling).toBe(10000);
  // Encodings apart only in how they are stored are one ring.
  const srgb = view("glasbey", "sdr-srgb", "srgb");
  const input = { ...srgb.shown.encoding, digitalEncodingMethod: "continuous" };
  expect(drawn(wheelDiagram, { ...srgb, input }).rings.map(({ roles }) => roles)).toEqual([["input", "output"], ["working"]]);
  // An encoding no primaries bound has nothing to draw.
  expect(volumeOf({ ...fromPreset("css-oklch"), imageState: "scene-referred" }, null)).toBeNull();
});

describe("the wheel", () => {
  it("reads hues in the model the palette came out in, its polar form, or the one it names", () => {
    const from = view("glasbey", "sdr-srgb", "srgb");
    const system = (working: Encoding, hues: string | null = null) => drawn(wheelDiagram, { ...from, working }, { hues }).system;
    expect([system(encodingOn("rgb")!), system(encodingOn("oklch")!), system(encodingOn("rgb")!, "ictcp")]).toEqual(["hsl", "oklch", "ictcp"]);
    // Asked for in OKLCh, a palette within the output shows its hues as asked, to its 8 bits.
    const asked = view("golden-two-levels", "sdr-oklch", "srgb", "oklch 0.7 0.08 0");
    const [first, second] = drawn(wheelDiagram, asked).marks;
    expect(Math.abs(turn(second.hue! - first.hue! - 360 / 1.618033988749895 ** 2 + 180) - 180)).toBeLessThan(2);
  });

  it("draws each hue of its ring at its own angle, as it reads the colours' hues", () => {
    const from = view("glasbey", "sdr-srgb", "srgb");
    for (const [id, hues] of [
      ["srgb", "oklch"],
      ["srgb", "hsl"],
      ["hdr-oled", "ictcp"],
    ] as const) {
      const encoding = encodingOf(id);
      const shown: stages.Stage = { ...from.shown, encoding };
      const { ring, volume } = outputRing(drawn(wheelDiagram, { ...from, shown }, { hues, backdrop: "view" }));
      const coords = ring.map((xy) => encode(encoding, brightestIn(xy, volume, true)));
      const read = drawn(wheelDiagram, { ...from, shown: { label: "", encoding, coords, stored: coords.map(() => 0) } }, { hues, backdrop: "view" });
      read.marks.forEach(({ hue }, i) => expect(Math.abs(turn(hue! - ((i + 0.5) * 360) / RING_STEPS + 180) - 180), `${id} ${hues}`).toBeLessThan(1e-6));
    }
  });

  it("walks the edge once where its hue goes back: that stretch spread evenly over the hues it goes back over", () => {
    // A hue that goes back between 100° and 102° of direction from white: 97° to 102° lie on the edge three times.
    const volume = volumeOf(encodingOf("srgb"), null)!;
    const directionOf = ([x, y]: Xy) => turn((Math.atan2(y - D65[1], x - D65[0]) * 180) / Math.PI);
    const folded = (d: number) => (d <= 95 || d >= 107 ? d : d <= 100 ? 95 + (7 * (d - 95)) / 5 : d <= 102 ? 102 - (5 * (d - 100)) / 2 : 97 + 2 * (d - 102));
    // From where the edge first reaches 97° to where it last leaves 102°.
    const [reached, left] = [95 + (5 * 2) / 7, 102 + 5 / 2];
    const directionFor = (hue: number) =>
      hue <= 95 || hue >= 107 ? hue : hue < 97 ? 95 + (5 * (hue - 95)) / 7 : hue <= 102 ? reached + ((left - reached) * (hue - 97)) / 5 : 102 + (hue - 97) / 2;
    ringOf(volume, (light) => folded(directionOf(xyOf(light)!))).forEach((xy, i) =>
      expect(directionOf(xy)).toBeCloseTo(directionFor(((i + 0.5) * 360) / RING_STEPS), 6),
    );
  });
});

describe("the backdrop", () => {
  const srgb = volumeOf(encodingOf("srgb"), null)!;

  it("is as bright as the output shows each chromaticity, within its gamut, none of a channel below its black", () => {
    for (const [id, top] of [
      ["srgb", 80],
      ["srgb-monitor", 100],
      ["hdr-oled", 1000],
    ] as const) {
      const volume = volumeOf(encodingOf(id), null)!;
      expect(brightestIn(D65, volume)[1], id).toBeCloseTo(top, 6);
      for (const xy of [
        [0.265, 0.69],
        [0.6, 0.35],
        [0.16, 0.02],
        [0.079, -0.1155],
      ] as Xy[])
        for (const purest of [false, true]) {
          const channels = channelsIn(volume, brightestIn(xy, volume, purest));
          expect(Math.max(...channels), `${id} ${xy}`).toBeCloseTo(1, 9);
          expect(Math.min(...channels), `${id} ${xy}`).toBeGreaterThan(-1e-9);
          if (purest) expect(Math.min(...channels), `${id} ${xy}`).toBeCloseTo(0, 9);
        }
    }
    // Toward a chromaticity below y = 0 too, as DaVinci Wide Gamut's blue: not away from it.
    const [x, y] = xyOf(brightestIn([0.079, -0.1155], srgb, true))!;
    expect((x - D65[0]) * (0.079 - D65[0]) + (y - D65[1]) * (-0.1155 - D65[1])).toBeGreaterThan(0);
  });

  it("goes as bright as the palette, or with no colour lit, as the diffuse white", () => {
    const { shown } = view("two-seed-blend", "aces2", "hdr-oled", "rgb srgb 0.8 0.3 0.1", "rgb srgb 0.1 0.4 0.7");
    const full = volumeOf(shown.encoding, null)!;
    const brightest = Math.max(...stages.lightsOf(shown).flatMap((light) => channelsIn(full, light)));
    expect(brightest).toBeLessThan(0.5);
    const capped = volumeOf(shown.encoding, palettePeak(shown))!;
    expect(channelsIn(full, brightestIn(D65, capped))[0]).toBeCloseTo(brightest, 9);
    expect(palettePeak({ ...shown, coords: [[0, 0, 0]] })).toBe(1);
  });
});
