import { describe, expect, it } from "vitest";
import { DEFAULT_LIBRARY, TEST_FILE, TEST_LIBRARY } from "../science/test-displays.ts";
import { say, textIn } from "../science/encodings/index.ts";
import { adviceOf, conversionSummary, type Change, type Words } from "./advice.ts";
import type { Item } from "./family.ts";
import { definitionOf, settingsOf, type Library } from "./families.ts";
import { readItem } from "./file.ts";
import { at, leavesOf, nested, startOf, type ConversionPart, type FamilyId } from "./schema.ts";
import { DISPLAY_CONVERSION, DISPLAY_HALTS, DISPLAY_SETTINGS, yourEncoding } from "../sheet/display-settings.ts";

const words: Words = { of: (texts) => textIn(texts, "standard"), say: (text, values) => say(text, "standard", values) };
const encodings = (id: string) => TEST_LIBRARY.encodings[id]?.encoding;
/** An item of the tests' library, changed: its values by path, and what is said of one of its settings. */
const itemOf = (family: FamilyId, id: string, changes: readonly Change[] = []) => {
  const { structure, item } = readItem(family, TEST_FILE[family][id], () => null);
  const leaves = leavesOf(settingsOf(family, structure));
  const change = new Map(changes);
  return { leaves, item: nested(leaves.map(({ path }) => [path, change.has(path) ? change.get(path) : at(item, path)])) };
};
const advice = (family: FamilyId, id: string, path: string, changes: readonly Change[] = []) => {
  const { leaves, item } = itemOf(family, id, changes);
  return adviceOf(leaves.find((leaf) => leaf.path === path)!.setting, path, item, words);
};

describe("a field of an encoding", () => {
  it("moves the fields it locks with it, as one change, and no others", () => {
    const changes = advice("encodings", "srgb", "space/transferFunction").changes("pq");
    expect(changes[0]).toEqual(["space/transferFunction", "pq"]);
    expect(new Map(changes).get("space/colourSpaceWhiteLuminance")).toBe(10000);
    expect(changes.every(([path]) => path.startsWith("space/"))).toBe(true);
  });

  it("says what locks it, with the lock's sources, and flags one chosen against its lock", () => {
    const locked = advice("encodings", "bt2100-pq", "space/colourSpaceWhiteLuminance");
    expect(locked.notices).toEqual([{ level: "note", text: "🔒 10000 cd/m², by PQ: PQ's signal 1 is 10 000 cd/m²", cite: [{ source: "st2084" }] }]);
    const against = advice("encodings", "bt2100-pq", "space/colourSpaceWhiteLuminance", [["space/colourSpaceWhiteLuminance", 100]]);
    expect(against.notices[0]).toMatchObject({ level: "invalid", text: expect.stringMatching(/^⚠ 🔒 PQ locks it to 10000 cd\/m²/) });
  });

  it("doesn't apply where its encoding has no use for it, and says why", () => {
    const peak = advice("encodings", "acescg", "medium/mediumWhiteLuminance");
    expect(peak.applies).toBe(false);
    expect(peak.notices[0].text).toMatch(/^Doesn't apply: /);
  });

  it("knows what stands in for it while it is unspecified, and how each option would do", () => {
    expect(advice("encodings", "srgb", "medium/mediumWhiteLuminance").standIn).toBe(80);
    expect(advice("encodings", "srgb", "space/digitalEncodingMethod").standIn).toBe("continuous");
    const { options } = advice("encodings", "srgb", "space/transferFunction");
    expect([options.get("srgb")?.status, options.get("acescct")?.status]).toEqual(["ok", "invalid"]);
    expect(options.get("acescct")?.why.length).toBeGreaterThan(0);
  });
});

describe("a conversion of the library", () => {
  it("greys a step another operator performs", () => {
    const performed = advice("conversions", "aces2", "gamutMapping");
    expect([performed.applies, performed.notices[0].text]).toEqual([false, expect.stringMatching(/^Doesn't apply: ACES 2.0 .* performs it$/)]);
    expect(advice("conversions", "relative-css4", "gamutMapping")).toMatchObject({ applies: true, notices: [] });
  });

  it("says where a number goes unused", () => {
    // Relative: its black point compensation is used, the scene's peak, the EETF's, not.
    expect(advice("conversions", "relative-css4", "blackPoint")).toMatchObject({ applies: true, notices: [] });
    expect(advice("conversions", "relative-css4", "scenePeak")).toMatchObject({
      applies: false,
      notices: [{ text: "Not used: no operator chosen takes it" }],
    });
    expect(advice("conversions", "relative-css4", "scenePeak", [["toneMapping", "eetf"]]).applies).toBe(true);
  });

  it("is summed up where it is chosen, by what of it applies between the encodings there", () => {
    const sum = (family: FamilyId, id: string, part: ConversionPart, conversion: string, changes: readonly Change[] = []) =>
      conversionSummary(part, DEFAULT_LIBRARY.conversions[conversion].choice, itemOf(family, id, changes).item, encodings, words);
    const output: ConversionPart = { hop: "output", from: "working" };
    expect(sum("pipelines", "sdr-srgb", output, "relative-css4")).toEqual({
      operators: ["linear Bradford", expect.any(String), "CSS Color 4 gamut mapping"],
      notices: [],
    });
    expect(sum("pipelines", "aces2", output, "aces2").operators).toHaveLength(1);
    // From a picture, the EETF maps from its medium's white: the scene's peak is unused.
    expect(sum("pipelines", "hdr-pq-1000-dwg", output, "eetf-css4", [["working", "srgb"]]).notices).toEqual([
      expect.objectContaining({ level: "note", text: expect.stringMatching(/^Scene's peak luminance not used: /) }),
    ]);
    // Into your display: a scene has no gamut to map into.
    const display = (encoding: string) =>
      conversionSummary({ hop: "display", to: "display" }, DEFAULT_LIBRARY.conversions["relative-clip"].choice, { display: encoding }, encodings, words)
        .operators;
    expect(display("srgb")).toContain("clip");
    expect(display("acescg")).not.toContain("clip");
  });
});

describe("a choice of an item", () => {
  const halting = { halts: definitionOf("views").halts!, library: TEST_LIBRARY, id: "0" };
  const of = (path: string, changes: readonly Change[] = []) => {
    const { leaves, item } = itemOf("views", "0", changes);
    return adviceOf(leaves.find((leaf) => leaf.path === path)!.setting, path, item, words, halting);
  };
  const fine = (options: ReadonlyMap<string, { status: string }>) => [...options].filter(([, { status }]) => status === "ok").map(([id]) => id);

  it("marks each option that would stop the view, by what its stages check, and says why under the setting to change", () => {
    // Equal spacing works in a perceptually uniform space: only a pipeline working in one.
    const pipelines = of("pipeline", [["generator", "equal-spacing"]]);
    expect(fine(pipelines.options)).toEqual(["icc", "css4", "sdr-oklch", "sdr-lchuv"]);
    expect(pipelines.options.get("sdr-srgb")!.why).toEqual([expect.stringMatching(/isn't one the generator works in: Ihaka/)]);
    // The generators the ACES pipeline's RGB working encoding breaks the rules of.
    expect(fine(of("generator").options)).not.toContain("equal-spacing");
    expect(fine(of("generator").options)).toContain("glasbey");
    // Chosen anyway: said under the pipeline, with the generator's sources.
    expect(of("pipeline", [["generator", "equal-spacing"]]).notices).toEqual([
      { level: "invalid", text: expect.stringMatching(/^⚠ The working encoding/), cite: [{ source: "ihaka2003", at: "5, 6" }] },
    ]);
    // A halt marks only the choices it involves: not the outputs, for the generator's rules.
    expect(fine(of("output", [["generator", "equal-spacing"]]).options)).toContain("srgb");
    // An output the output conversion can't reach: the EETF into a scene.
    expect(of("output", [["pipeline", "hdr-pq-1000-dwg"]]).options.get("acescg")).toEqual({ status: "invalid", why: [expect.stringMatching(/can't be made/)] });
  });
});

describe("what the views through an item would stop at", () => {
  const fine = (options: ReadonlyMap<string, { status: string }>) => [...options].filter(([, { status }]) => status === "ok").map(([id]) => id);
  const viewWith = (changes: Partial<Library["views"][string]>): Library => ({
    ...TEST_LIBRARY,
    views: { "0": { ...TEST_LIBRARY.views["0"], ...changes } },
  });

  it("marks a pipeline's choices by every view through it, said with the view's name", () => {
    const library = viewWith({ generator: "equal-spacing", pipeline: "sdr-srgb" });
    const { leaves, item } = itemOf("pipelines", "sdr-srgb");
    const of = (path: string, id = "sdr-srgb") =>
      adviceOf(leaves.find((leaf) => leaf.path === path)!.setting, path, item, words, { halts: definitionOf("pipelines").halts!, library, id });
    expect(fine(of("working").options)).toEqual(["icc-pcs", "css-lab", "css-lch", "css-oklab", "css-oklch", "oklch-scene", "lchuv-scene"]);
    expect(of("working").notices).toEqual([expect.objectContaining({ level: "invalid", text: expect.stringMatching(/^⚠ .+: The working encoding/) })]);
    // A pipeline no view runs through: nothing of theirs.
    expect(of("working", "sdr-rec709").notices).toEqual([]);
  });

  it("marks your display's conversion by every view's output on it", () => {
    // From a scene, no inverse of BT.2446's method A: it starts from an SDR medium's light.
    const library = viewWith({ output: "acescg" });
    library.conversions = {
      ...library.conversions,
      expand: { name: "", note: "", choice: { ...library.conversions["relative-clip"].choice, toneMapping: "bt2446a-inverse" } },
    };
    const leaves = leavesOf(DISPLAY_SETTINGS);
    const item = nested(leaves.map(({ path, setting }) => [path, startOf(setting)]));
    const { options } = adviceOf(leaves.find(({ path }) => path === "conversion")!.setting, "conversion", item, words, {
      halts: DISPLAY_HALTS,
      library,
      id: null,
    });
    expect(options.get("expand")).toEqual({ status: "invalid", why: [expect.stringMatching(/can't be made: BT.2446 method A, inverse/)] });
    expect(options.get("relative-clip")?.status).toBe("ok");
  });
});

describe("your display as it is", () => {
  const leaves = leavesOf(DISPLAY_SETTINGS);
  /** Your display's settings as they start (sRGB: white 80 cd/m², D65, BT.709), with what you give of it. */
  const yours = (given: readonly Change[]) => {
    const change = new Map(given);
    return nested(leaves.map(({ path, setting }) => [path, change.has(path) ? change.get(path) : startOf(setting)]));
  };
  const of = (path: string, item: Item) =>
    adviceOf(leaves.find((leaf) => leaf.path === path)!.setting, path, item, words, { halts: DISPLAY_HALTS, library: DEFAULT_LIBRARY, id: null });
  const srgb = DEFAULT_LIBRARY.encodings.srgb.encoding;

  it("takes what you give of it in place of its encoding's own, which stands in for it, and judges your display as it is", () => {
    const item = yours([["overrides/mediumWhiteChromaticity", "0.2 0.7"]]);
    expect(of("overrides/mediumWhiteChromaticity", item).standIn).toBe("d65");
    // A white outside BT.709's primaries: BT.2020's hold it (beyond the encoding's primaries:
    // unusual); the encoding's own, left unset, doesn't.
    const gamut = of("overrides/colourGamut", item);
    expect(gamut.notices).toEqual([expect.objectContaining({ level: "invalid", text: expect.stringMatching(/lies inside the gamut's primaries/) })]);
    expect(["bt2020", "bt709", ""].map((id) => gamut.options.get(id)?.status)).toEqual(["unusual", "invalid", "invalid"]);
    // Only what is given is written: what its locks move moves in your display's encoding.
    expect(of("overrides/mediumWhiteLuminance", item).changes(400)).toEqual([["overrides/mediumWhiteLuminance", 400]]);
    expect(yourEncoding(srgb, yours([["overrides/mediumWhiteLuminance", 400]])).colourSpaceWhiteLuminance).toBe(400);
  });

  it("converts into your display as it is, and stops the page where that can't be made", () => {
    // No background to adapt to: CAM16 can't see the picture on it.
    const item = yours([["overrides/imageBackground", 0]]);
    const choice = DEFAULT_LIBRARY.conversions["relative-clip"].choice;
    expect(conversionSummary(DISPLAY_CONVERSION, choice, item, encodings, words).notices).toEqual([
      expect.objectContaining({ level: "invalid", text: expect.stringMatching(/^⚠ CAM16.*: .*background/) }),
    ]);
    expect(DISPLAY_HALTS.of(item, DEFAULT_LIBRARY, null)).toContainEqual(
      expect.objectContaining({ about: "conversion", text: expect.stringMatching(/CAM16/) }),
    );
  });
});
