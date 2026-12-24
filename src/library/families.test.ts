import { describe, expect, it } from "vitest";
import { DEFAULT_LIBRARY, HDR_OLED } from "../science/test-displays.ts";
import { definitionOf, namesIn, settingsOf, type Library } from "./families.ts";
import { DEFAULTS, readItem } from "./file.ts";
import { FAMILIES, isGroup, leavesOf, type FamilyId, type Node } from "./schema.ts";

const names = (library: Library) => namesIn((family, id) => library[family][id]);
/** What an item with these values is called with no name of its own. */
const autoName = <F extends FamilyId>(family: F, value: Library[F][string]) => definitionOf(family).autoName(value, names(DEFAULT_LIBRARY).shown);

describe("an item with no name of its own is called by what it does", () => {
  it("a diagram: its type, and its settings where they aren't as they start", () => {
    const d = DEFAULT_LIBRARY.diagrams;
    const wheel = d["hue-wheel"];
    expect(autoName("diagrams", wheel)).toBe("Hue wheel · hues read in the palette's");
    expect(autoName("diagrams", { ...wheel, settings: { hues: "oklch", backdrop: "view" } })).toBe("Hue wheel · OKLCh · Up to the most the output takes");
    expect(autoName("diagrams", { ...d["cie-1931"], settings: { projection: "uv", backdrop: "palette" } })).toBe("Chromaticity · CIE 1976 u′v′");
    expect(autoName("diagrams", { ...d["volume-itp"], settings: { space: "oklab" } })).toMatch(/^Volume \(3D\) · OKLab/);
  });

  it("a pipeline: its working encoding and its conversions, as they are called", () => {
    expect(autoName("pipelines", DEFAULT_LIBRARY.pipelines.aces2)).toBe("ACEScg, in ACES 2.0 inverse, out ACES 2.0");
  });

  it("a conversion: the operator of each step but those another performs, with what each takes that isn't its default", () => {
    const c = DEFAULT_LIBRARY.conversions;
    expect(autoName("conversions", c["relative-css4"])).toBe("Bradford · CAM16 · relative · CSS 4 mapping");
    expect(autoName("conversions", c.aces2)).toBe("ACES 2.0");
    const eetf = c["eetf-css4"].choice;
    expect(autoName("conversions", { ...c["eetf-css4"], choice: { ...eetf, params: { ...eetf.params, scenePeak: 4000 } } })).toBe(
      "Bradford · CAM16 · BT.2408 EETF (scene's peak luminance: 4000 cd/m²) · CSS 4 mapping",
    );
  });

  it("an encoding: its colour space, image state, white and its medium's range, where it has one", () => {
    const named = (encoding: typeof HDR_OLED) => autoName("encodings", { name: "", note: "", encoding });
    expect(named(HDR_OLED)).toBe("RGB on BT.2100 PQ · output-referred · white 150 · 0.0005–1000 cd/m²");
    expect(named(DEFAULT_LIBRARY.encodings.srgb.encoding)).toBe("RGB on sRGB · output-referred · white 80 · 0.2–80 cd/m²");
    expect(named(DEFAULT_LIBRARY.encodings.acescg.encoding)).toBe("RGB on ACEScg · scene-referred");
  });

  it("a generator: where its formula works, and the colour it gives; each of the default ones told apart", () => {
    const g = DEFAULT_LIBRARY.generators;
    expect(autoName("generators", g["golden-angle"])).toBe("rotateHue(seed, n * 360 / phi^2)");
    expect(autoName("generators", g.glasbey)).toBe("n == 0 ? seed : farthest(grid(k), prev)");
    expect(autoName("generators", { ...g.glasbey, formula: "[h, s, l]" })).toBe("[h, s, l]");
    expect(autoName("generators", { ...g.glasbey, formula: "{}\n[h, s, l]\n# the colour" })).toBe("[h, s, l]");
    const all = Object.values(g).map((item) => autoName("generators", item));
    expect(new Set(all).size).toBe(all.length);
  });

  it("a view: what it compares, as those are called, and what it sets of its own", () => {
    const library = structuredClone(DEFAULT_LIBRARY) as Library;
    library.pipelines.aces2.name = "My ACES";
    library.generators.glasbey.name = "";
    library.encodings.srgb.name = " ";
    const view = library.views["0"];
    view.seedsIn = "acescg";
    view.own = { seeds: { seed: [0.5, 0.2, 0.1] }, params: { k: 12, N: 12 } };
    library.views["1"] = { ...view, name: "", pipeline: "gone-one", output: "bt2100-pq", seedsIn: null, own: { seeds: {}, params: {} } };
    const { auto, shown } = names(library);
    expect(shown("views", "0")).toBe(
      "n == 0 ? seed : farthest(grid(k), prev) → My ACES → RGB on sRGB · output-referred · white 80 · 0.2–80 cd/m² (seeds in ACEScg, seed 0.5 0.2 0.1, k 12, N 12)",
    );
    expect(shown("views", "1")).toContain("→ gone-one (gone) →");
    // Its own name, given, is shown; its values' name stays at hand.
    expect(shown("pipelines", "aces2")).toBe("My ACES");
    expect(auto("pipelines", "aces2")).toBe(autoName("pipelines", library.pipelines.aces2));
    library.views["1"].name = "  Mine  ";
    expect(shown("views", "1")).toBe("Mine");
  });
});

describe("a family's settings", () => {
  const library = (family: FamilyId, id: unknown) => (path: string) => (DEFAULTS[family][String(id)] as Record<string, unknown> | undefined)?.[path];
  const trees = FAMILIES.flatMap((family) =>
    Object.entries(DEFAULTS[family]).map(([id, raw]) => ({ of: `${family}/${id}`, nodes: settingsOf(family, readItem(family, raw, library).structure) })),
  );

  it("are plain data, so the page and the workers make the same of them", () => {
    for (const { of, nodes } of trees) expect(JSON.parse(JSON.stringify(nodes)), of).toEqual(nodes);
  });

  it("each say what they are, and those that may be left unset what happens then", () => {
    const groups = (nodes: readonly Node[]): Node[] => nodes.flatMap((node) => (isGroup(node) ? [node, ...groups(node.settings)] : []));
    for (const { of, nodes } of trees) {
      for (const { path, setting } of leavesOf(nodes)) {
        expect(setting.note?.length, `${of}/${path}`).toBeGreaterThan(3);
        expect(setting.unset !== undefined && setting.default !== undefined, `${of}/${path}: a default and unset`).toBe(false);
        if (setting.unset !== undefined) {
          expect(setting.unset.label.length, `${of}/${path}`).toBeGreaterThan(2);
          expect(setting.unset.means, `${of}/${path}`).toMatch(/^.{10,}\.$/s);
        }
      }
      for (const group of groups(nodes)) expect(group.name.standard, of).not.toBe("");
    }
  });
});
