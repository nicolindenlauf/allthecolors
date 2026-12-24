import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bindFunctions, compileFormula } from "../formulas/index.ts";
import { figuresOf, ungrouped } from "../science/encodings/index.ts";
import { DEFAULTS, readItem, readLibrary, writeItem } from "./file.ts";
import { fileText } from "./file-text.ts";
import { FAMILIES } from "./schema.ts";

const nowhere = () => null;
const items = FAMILIES.flatMap((family) => Object.entries(DEFAULTS[family]).map(([id, raw]) => ({ family, id, raw })));
const inDefaults = readLibrary(DEFAULTS, nowhere);

describe("the library as it comes", () => {
  it("is a library file like any other: read with no problems, written back the same", () => {
    expect(inDefaults.problems).toEqual([]);
    const read = new Map(inDefaults.items.map((item) => [`${item.family}/${item.id}`, item]));
    const library = (family: string, id: unknown) => (path: string) => (read.get(`${family}/${id}`)?.item as Record<string, unknown> | undefined)?.[path];
    const written = Object.fromEntries(
      FAMILIES.map((family) => [
        family,
        Object.fromEntries(Object.entries(DEFAULTS[family]).map(([id, raw]) => [id, writeItem(family, readItem(family, raw, library))])),
      ]),
    );
    expect(written).toEqual(DEFAULTS);
    // As its file is laid out, too: what the page's export gives can take its place.
    expect(fileText(written)).toBe(readFileSync(new URL("./defaults.json", import.meta.url), "utf8"));
  });

  it("cites a source for every item but what is only put together of cited ones (a view)", () => {
    for (const { family, id, raw } of items) if (family !== "views") expect((raw.cite as unknown[] | undefined)?.length, `${family}/${id}`).toBeGreaterThan(0);
  });

  it("has only formulas and functions that compile", () => {
    const functions = bindFunctions(Object.values(DEFAULTS.functions).map((raw) => [raw.definition].flat().join("\n")));
    expect(functions.each.map(({ error }) => error)).toEqual(functions.each.map(() => null));
    for (const { family, id, item } of inDefaults.items)
      if (family === "generators") expect(() => compileFormula(String(item.formula), functions), id).not.toThrow();
  });
});

describe("reading a file", () => {
  const read = (file: unknown) => readLibrary(file, nowhere).problems.map(({ at, problem }) => `${at}: ${problem}`);

  it("takes a formula as text, its lines, or its declaration and lines", () => {
    const forms = ["{}\nrotateHue(seed, n)", ["{}", "rotateHue(seed, n)"], { declaration: {}, lines: "rotateHue(seed, n)" }];
    const texts = forms.map((formula) => readItem("generators", { formula }, nowhere).item.formula as string);
    expect(texts.map((text) => text.replace(/\s/g, ""))).toEqual(texts.map(() => "{}rotateHue(seed,n)"));
  });

  it("takes a generator's rules as a manifest's are written, and says what is wrong with one", () => {
    const rule = { field: "colourModel", in: ["oklch"], reason: "{colourModel=} isn't OKLCh.", cite: [] };
    const problems = (...requires: unknown[]) => read({ generators: { a: { formula: "{}\nseed", requires } } });
    expect(problems(rule, { formula: "imageState == 'scene-referred'", reason: "Not a scene.", cite: [] })).toEqual([]);
    expect(problems({ ...rule, in: ["okl"] })).toEqual(['generators/a/requires: colourModel has no option "okl"']);
    expect(problems({ ...rule, reason: "{colourModle=} isn't OKLCh." })[0]).toMatch(/^generators\/a\/requires: its reason: /);
    expect(problems({ field: "colourModel", formula: "true", reason: "Both.", cite: [] })[0]).toMatch(/^generators\/a\/requires: a rule is /);
    expect(problems({ formula: "imageState ==", reason: "Not a scene.", cite: [] })).toHaveLength(1);
  });

  it("takes a view's seeds as their numbers", () => {
    const file = (seed: unknown) => ({
      encodings: { e: DEFAULTS.encodings.srgb },
      pipelines: { p: { working: "e" } },
      generators: { g: { formula: "{}\nseed" } },
      views: { 0: { generator: "g", pipeline: "p", output: "e", seeds: { seed } } },
    });
    expect(read(file([0.5, 0.5, 0.5]))).toEqual([]);
    expect(read(file("hsl 0 100 50"))).toEqual([expect.stringMatching(/^views\/0\/seeds\/seed: "hsl 0 100 50" is not a list of numbers/)]);
  });

  it("takes chromaticities given as numbers as a file writes them, and writes them back so", () => {
    const xy = { red: [0.6826, 0.3066], green: [0.2265, 0.7304], blue: [0.1464, 0.0478] };
    const pq = DEFAULTS.encodings["bt2100-pq"];
    const display = (white: number[]) => ({ ...pq, medium: { ...(pq.medium as object), mediumWhiteChromaticity: white, colourGamut: xy } });
    const read_ = readItem("encodings", display([0.3134, 0.3291]), nowhere);
    expect(figuresOf(ungrouped(read_.item)).gamut).toEqual(xy);
    expect(writeItem("encodings", read_)).toEqual(display([0.3134, 0.3291]));
    expect(read({ encodings: { e: display([0.5, 0.6]) } })).toEqual([
      "encodings/e/medium/mediumWhiteChromaticity: (0.5, 0.6) is no real colour's chromaticity: x at least 0, y above 0, x + y at most 1",
    ]);
  });

  it("says what is missing, and what an id can't be", () => {
    expect(read({ functions: { a: {} } })).toEqual(["functions/a/definition: has to be given"]);
    expect(read({ functions: { order: { definition: "f(x) = x" } } })[0]).toMatch(/^functions\/order: an id is/);
    expect(read({ functions: { a: { definition: "f(x) = x", note: null } } })).toEqual(["functions/a/note: can't be left unset"]);
    expect(read({ functions: { a: { definition: "f(x) = x", note: { value: "Mine.", ignored: true } } } })).toEqual([
      'functions/a/note: it can\'t be left unset, so nothing of it is {"value": …, "ignored": …}',
    ]);
    expect(read([])[0]).toMatch(/a library file is/);
  });
});
