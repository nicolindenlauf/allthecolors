import { describe, expect, it } from "vitest";
import { channelsFor, encodingOn, seedFromText, seedIn, spaceEncoding, withModel } from "../science/colour.ts";
import { decode, encode, figuresOf, fromPreset, type Encoding } from "../science/encodings/index.ts";
import type { Vec3 } from "../science/linear.ts";
import { intoWorking, lightsOf } from "../science/pipeline.ts";
import { DEFAULT_LIBRARY, HDR_OLED, pipelineOf } from "../science/test-displays.ts";
import { logScale } from "./settings/log-scale.ts";

/** How far over its white a lightness or linear slider goes: eight times, the light the blocks' ranges are written for. */
const HEADROOM = 8;
const SRGB = spaceEncoding("srgb")!;
const P3 = spaceEncoding("display-p3")!;
const BT2020 = spaceEncoding("bt2020")!;
/** A seed's encoding as the fields that tell it apart here. */
const fieldsOf = (e: Encoding) => [e.colourModel, e.primaries, e.transferFunction];
const DWG = DEFAULT_LIBRARY.encodings["dwg-di"].encoding;

describe("the picker", () => {
  it("slides a seed's own channels, lightness up to eight times its encoding's white", () => {
    const oklch = encodingOn("oklch")!;
    expect(channelsFor(oklch).map((c) => c.name)).toEqual(["L", "C", "h"]);
    const [l] = channelsFor(oklch);
    // Relative values span sRGB's medium: 0 its 0.2 cd/m² black, 1 its 80 cd/m² white.
    const eightWhites = 0.2 + HEADROOM * (80 - 0.2);
    expect(decode(oklch, [l.max, 0, 0])[1]).toBeCloseTo(eightWhites, 6);
    const lch = encodingOn("lch")!;
    const [cieL] = channelsFor(lch);
    expect(decode(lch, [cieL.max, 0, 0])[1]).toBeCloseTo(eightWhites, 6);
    // Into the working encoding relative to its white (the input conversion's default): eight times
    // that (as its float32 code values hold it).
    const [into] = lightsOf(intoWorking({ encoding: oklch, coords: [[l.max, 0, 0]] }, DWG, pipelineOf("sdr-srgb").input));
    expect(into[1]).toBeCloseTo(HEADROOM * figuresOf(DWG).adoptedLuminance, 3);
    expect(channelsFor(withModel(P3, "hsl")).map((c) => [c.name, c.min, c.max])).toEqual([
      ["H", 0, 360],
      ["S", 0, 100],
      ["L", 0, 100],
    ]);
  });

  it("gives RGB the range of its transfer function: linear to the headroom, encoded to 1", () => {
    const top = (e: Encoding) => channelsFor(e)[0].max;
    expect(top(SRGB)).toBe(1);
    expect(top(spaceEncoding("bt2100-pq")!)).toBe(1);
    expect(top(spaceEncoding("acescct")!)).toBe(1.468);
    // DaVinci Intermediate's 1 is linear 100.
    expect(top(DWG)).toBe(1);
    expect(top(fromPreset("acescg") as Encoding)).toBe(HEADROOM);
  });

  it("reaches 10000 cd/m² in the absolute models", () => {
    const white: Vec3 = [9504.7, 10000, 10888.3];
    const jz = encodingOn("jzczhz")!;
    expect(encode(jz, white)[0]).toBeLessThanOrEqual(channelsFor(jz)[0].max);
    expect(encode(seedFromText("ictcp 0 0 0")!.encoding, white)[0]).toBeCloseTo(1, 2);
  });
});

describe("taking a colour in", () => {
  it("brings its encoding where it names a space", () => {
    expect(fieldsOf(seedFromText("rgb display-p3 1 0 0", BT2020)!.encoding)).toEqual(fieldsOf(P3));
    expect(fieldsOf(seedFromText("color(display-p3 1 0 0)", BT2020)!.encoding)).toEqual(fieldsOf(P3));
    expect(fieldsOf(seedFromText("color(srgb 1 0 0)", BT2020)!.encoding)).toEqual(fieldsOf(SRGB));
    expect(seedFromText("color(rec2100-pq 0.58 0.58 0.58)", SRGB)!.encoding.transferFunction).toBe("pq");
  });

  it("puts a notation that names no space on the encoding it is taken onto, its numbers as they are", () => {
    const hsl = seedFromText("hsl 0 100 50", P3)!;
    expect([fieldsOf(hsl.encoding), hsl.coords]).toEqual([
      ["hsl", "p3", "srgb"],
      [0, 100, 50],
    ]);
    expect(seedFromText("rgb 1 0 0", DWG)!.encoding).toBe(seedIn(DWG, [1, 0, 0]).encoding);
    // Taken onto nothing: sRGB.
    expect(seedFromText("hsl 0 100 50")!.encoding.primaries).toBe("bt709");
  });

  it("takes CSS as CSS means it: hsl() and hex on sRGB, whatever it is taken onto", () => {
    expect(fieldsOf(seedFromText("hsl(0 100% 50%)", P3)!.encoding)).toEqual(["hsl", "bt709", "srgb"]);
    expect(fieldsOf(seedFromText("#ff0000", BT2020)!.encoding)).toEqual(["rgb", "bt709", "srgb"]);
  });

  it("gives a model that takes no primaries none, whatever it is taken onto", () => {
    const oklch = seedFromText("oklch 0.7 0.15 30", P3)!;
    expect([oklch.encoding.colourModel, oklch.encoding.primaries, oklch.coords]).toEqual(["oklch", "none", [0.7, 0.15, 30]]);
    expect(seedFromText("oklch(0.7 0.15 30)", P3)!.encoding.colourModel).toBe("oklch");
  });

  it("brings the space it names, else goes on the one it is taken onto (custom: that one, whatever it is)", () => {
    expect(seedFromText("hsl display-p3 120 100 50", BT2020)).toEqual(seedIn(withModel(P3, "hsl"), [120, 100, 50]));
    expect(seedFromText("hsl srgb 0 100 50", BT2020)).toEqual(seedIn(withModel(SRGB, "hsl"), [0, 100, 50]));
    expect(seedFromText("hsl 0 100 50", withModel(P3, "hsl"))!.encoding.primaries).toBe("p3");
    expect(seedFromText("rgb custom 0.5 0.5 0.5", HDR_OLED)).toEqual(seedIn(withModel(HDR_OLED, "rgb"), [0.5, 0.5, 0.5]));
    expect(seedFromText("rgb custom 0.5 0.5 0.5")).toBeNull();
  });
});

describe("luminance sliders", () => {
  it("give each decade the same width", () => {
    const { positionOf, valueOf } = logScale(1, 10000, 1);
    expect([1, 10, 100, 1000, 10000].map(positionOf)).toEqual([0, 250, 500, 750, 1000]);
    expect(valueOf(500)).toBe(100);
    expect(valueOf(577)).toBe(203);
    expect(valueOf(1000)).toBe(10000);
  });

  it("start at 0 where the range does, and keep the step", () => {
    const { low, positionOf, valueOf } = logScale(0, 10, 0.0001);
    expect(low).toBe(0.0001);
    expect(valueOf(0)).toBe(0);
    expect(positionOf(0)).toBe(0);
    expect(valueOf(1000)).toBe(10);
    expect(valueOf(400)).toBeCloseTo(0.01, 6);
    for (let p = 1; p <= 1000; p += 37) expect(Math.round(valueOf(p) / 0.0001) * 0.0001).toBeCloseTo(valueOf(p), 10);
  });

  it("stay within the range", () => {
    const { valueOf } = logScale(48, 10000, 1);
    expect(valueOf(0)).toBe(48);
    expect(valueOf(1000)).toBe(10000);
  });
});
