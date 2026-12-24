import { expect, it } from "vitest";
import { DEFAULT_LIBRARY } from "../test-displays.ts";
import { deltaEitp, itpIn } from "../delta-e.ts";
import { mulVec, onWhite, rgbToXyz, xyToXYZ, type Vec3 } from "../linear.ts";
import { isNoticeable } from "../pipeline.ts";
import { checkHop, decode, encode, figuresOf, fromPreset, channelsOf, planHop, PRESETS, store, type Encoding, type HopChoice } from "./index.ts";

const LITERAL = DEFAULT_LIBRARY.conversions.literal.choice;
const by = (over: Partial<HopChoice>): HopChoice => ({ ...LITERAL, chromaticAdaptation: "bradford", ...over });
const close = (a: readonly number[], b: readonly number[], digits = 9) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], digits));

it("every colour comes back from every encoding of the library, or what was lost is said", () => {
  const unsaid: string[] = [];
  for (const { id, values: from } of PRESETS) {
    const channels = channelsOf(from).map(({ range }) => range ?? [0, 1]);
    const at = [0, 0.5, 1];
    const lights = at.flatMap((a) =>
      at.flatMap((b) =>
        at.map((c) =>
          decode(
            from,
            [a, b, c].map((v, i) => channels[i][0] + v * (channels[i][1] - channels[i][0])),
          ),
        ),
      ),
    );
    const itp = itpIn(from);
    for (const { id: other, values: to } of PRESETS) {
      if (id === other) continue;
      const [there, back] = [planHop("output", from, to, LITERAL, { quantise: false }), planHop("output", to, from, LITERAL, { quantise: false })];
      const lost = lights.some((light) => {
        const gone = there.runLight(light);
        const again = back.runLight(decode(to, gone.coords));
        const said = Math.max(gone.record.stored, again.record.stored);
        // Each conversion measures beside its own two whites, so near 1 the two figures differ a little.
        const apart = deltaEitp(itp(light), itp(decode(from, again.coords)));
        return isNoticeable(apart) && !isNoticeable(said) && said < apart / 2;
      });
      if (lost) unsaid.push(`${id} → ${other}`);
    }
  }
  expect(unsaid).toEqual([]);
}, 30000);

it("stores numbers as the digital encoding method's codes, held to its range, and CIELAB as the ICC codes it", () => {
  const as = (id: string, digitalEncodingMethod: string, coords: number[]) => store({ ...fromPreset(id), digitalEncodingMethod }, coords);
  close(as("srgb", "int8", [0.5, 1.2, -0.1]), [128 / 255, 1, 0]);
  close(as("bt709", "int10-narrow", [1, 0, 0.5]), [1, 0, (502 / 4 - 16) / 219]);
  close(as("bt2100-pq", "int10-narrow", [0.4, 0.4, 0.4]), [350 / 876, 350 / 876, 350 / 876]);
  close(as("scrgb", "int16-scrgb", [0, -0.6, 7.6]), [0, -0.5, 61439 / 8192]);
  // ICC.1 tables 12 and 13: L* 0 to 100, a* and b* −128 to 127.
  close(as("icc-pcs", "int8", [50, 20.4, -128.6]), [(128 * 100) / 255, 20, -128]);
  close(as("icc-pcs", "int16", [50, 0.001, -128]), [(32768 * 100) / 65535, 0, -128]);
});

it("leaves a colour's numbers as they are between encodings alike in all the conversion reads of them", () => {
  const p3 = fromPreset("display-p3");
  const elsewhere = { ...p3, ambientIlluminance: 500 };
  // On the gamut's faces: a pass through XYZ would bring it back a rounding outside.
  const css4 = by({ toneMapping: "relative", gamutMapping: "css4" });
  const { coords, record } = planHop("output", elsewhere, p3, css4).run([1, 0, 0.5]);
  expect([coords, record.stored]).toEqual([[1, 0, 0.5], 0]);
  // CAM16 reads the room.
  expect(checkHop("output", elsewhere, p3, { ...css4, appearance: "cam16" }).identical).toBe(false);
});

it("lets an operator perform other steps, and says which rule a choice breaks and which number is out of range", () => {
  const [scene, pq] = [fromPreset("acescg"), fromPreset("bt2100-pq")];
  const reasons = (from: Encoding, to: Encoding, over: Partial<HopChoice>) => checkHop("output", from, to, by(over)).issues.map(({ reason }) => reason);
  expect(checkHop("output", scene, pq, by({ toneMapping: "aces2" })).steps.gamutMapping.performedBy).toBe("aces2");
  expect(reasons(pq, scene, { toneMapping: "aces2" })[0]).toMatch(/needs a reference medium/);
  expect(reasons(scene, pq, { toneMapping: "eetf", params: { scenePeak: 20000 } })).toEqual(["scene's peak luminance must be from 1 to 10000 cd/m²"]);
  // What it needs an exact operator for, no other gets into.
  expect(checkHop("exact", scene, pq, by({ toneMapping: "eetf" })).valid).toBe(false);
});

it("measures how far each step moved a colour: nothing where there is nothing to do, black and white kept, a clip by what it cut", () => {
  const [srgb, p3, pq] = [fromPreset("srgb"), fromPreset("display-p3"), fromPreset("bt2100-pq")];
  const moves = (from: Encoding, to: Encoding, over: Partial<HopChoice>, coords: number[]) => {
    const { steps, stored } = planHop("output", from, to, by({ toneMapping: "relative", ...over }), { quantise: false }).run(coords).record;
    return { tone: steps.toneMapping.moved, gamut: steps.gamutMapping.moved, look: steps.appearance.moved, stored };
  };
  // Display P3 holds all of sRGB: no gamut mapping moves any of it.
  for (const gamutMapping of ["clip", "css4", "bt2407"]) expect(moves(srgb, p3, { gamutMapping }, [1, 0.2, 0]).gamut, gamutMapping).toBeLessThan(1e-6);
  expect(moves(p3, srgb, { gamutMapping: "clip" }, [1, 0, 0]).gamut).toBeGreaterThan(1);
  // Onto its own gamut, whose two edges then differ by rounding alone: colours beyond it land on it.
  const own = planHop(
    "output",
    srgb,
    { ...srgb, mediumWhiteLuminance: 100, digitalEncodingMethod: "continuous" },
    by({ toneMapping: "absolute", gamutMapping: "bt2407" }),
  );
  for (let r = 0.05; r <= 1; r += 0.05)
    for (let g = 0.05; g <= 1; g += 0.05) {
      const { light } = own.runLight(mulVec(rgbToXyz(onWhite(figuresOf(srgb).gamut!, figuresOf(srgb).medium.whitePoint)), [100 * r, 100 * g, -10])).record.steps
        .gamutMapping;
      expect(Math.min(...light), `${r}, ${g}`).toBeGreaterThanOrEqual(0);
    }
  // P3's red, a hair outside BT.2020, is below PQ's 0: the signal can't hold it.
  expect(moves(p3, pq, {}, [1, 0, 0]).stored).toBeGreaterThan(0);
  // ACES 2.0 renders: it moves what it is given.
  expect(moves(fromPreset("acescg"), srgb, { toneMapping: "aces2" }, [1, 1, 1]).tone).toBeGreaterThan(1);
  const dark = { ...srgb, ambientIlluminance: 0 };
  for (const [grey, moved] of [
    [0, false],
    [0.5, true],
    [1, false],
  ] as const)
    expect(moves(srgb, dark, { appearance: "cam16" }, [grey, grey, grey]).look > 1e-6, `grey ${grey}`).toBe(moved);
});

it("keeps greys grey on any white: through every tone curve into ROMM RGB's D50, and CSS's lab() clipped on its D65 display", () => {
  const [pq, romm] = [fromPreset("bt2100-pq"), { ...fromPreset("romm-rgb"), digitalEncodingMethod: "continuous" }];
  for (const toneMapping of ["eetf", "bt2446a", "bt2446c", "aces2", "relative"]) {
    const [r, g, b] = planHop("output", pq, romm, by({ toneMapping }), { quantise: false }).run([0.6, 0.6, 0.6]).coords;
    // BT.2446 C's matrices are printed to four decimals, and ACES 2.0 renders in single steps of its tables.
    close([r, b], [g, g], toneMapping === "bt2446c" || toneMapping === "aces2" ? 2 : 9);
  }
  for (const gamutMapping of ["clip", "css4"])
    close(planHop("output", fromPreset("srgb"), fromPreset("css-lab"), by({ toneMapping: "relative", gamutMapping })).run([1, 1, 1]).coords, [100, 0, 0], 6);
});

it("runs BT.2446's method C without a step at its knee, and back up to the HDR display's peak, no further, the chromaticity kept", () => {
  const [hdr, sdr] = [fromPreset("bt2100-hlg"), fromPreset("bt709")];
  const [down, up] = [planHop("output", hdr, sdr, by({ toneMapping: "bt2446c" })), planHop("output", sdr, hdr, by({ toneMapping: "bt2446c-inverse" }))];
  const grey = (Y: number): Vec3 => xyToXYZ([0.3127, 0.329], Y);
  // Around its knee, at 69.8 cd/m², it rises by less than what goes in: 0.838 of it.
  const around = Array.from({ length: 201 }, (_, i) => down.runLight(grey(69.7 + i / 1000)).record.steps.toneMapping.light[1]);
  around.slice(1).forEach((Y, i) => expect(Y - around[i]).toBeLessThan(1 / 1000));
  // To the four decimals the report prints its matrices to.
  close(
    up.runLight(grey(200)).record.steps.toneMapping.light.map((v) => v / 1000),
    grey(1),
    4,
  );
});

it("holds light an HLG display can't give at none channel by channel: a blue beyond BT.2020 keeps its blue", () => {
  const hlg: Encoding = { ...fromPreset("bt2100-hlg"), mediumBlackLuminance: 0, digitalEncodingMethod: "continuous" };
  const { gamut, medium } = figuresOf(hlg);
  const light = (rgb: Vec3) => mulVec(rgbToXyz(onWhite(gamut!, medium.whitePoint)), rgb);
  close(decode(hlg, encode(hlg, light([-20, -40, 100]))), light([0, 0, 100]), 6);
});

it("tone maps blue light of no luminance or less, as a camera gives, without blowing it up, whichever the curve", () => {
  for (const toneMapping of ["eetf", "bt2446a", "bt2446c", "aces2"]) {
    const h = planHop("output", { ...fromPreset("bt2100-pq"), digitalEncodingMethod: "continuous" }, fromPreset("srgb"), by({ toneMapping }));
    // Blue light of ever less luminance, none and below.
    for (let Y = 0; Y > -1; Y -= 0.01) {
      const mapped = h.runLight([0.64, Y, 4.68]).record.steps.toneMapping.light;
      expect(Math.max(...mapped.map(Math.abs)), `${toneMapping}, Y ${Y}`).toBeLessThan(10);
    }
  }
});
