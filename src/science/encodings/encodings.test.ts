import { describe, expect, it } from "vitest";
import {
  CONCEPTS,
  FIELDS,
  FIELD_IDS,
  isAbsolute,
  HELPERS,
  PRESETS,
  TERMINOLOGIES,
  applyLocks,
  choose,
  fieldOf,
  figuresOf,
  formulaFields,
  fromPreset,
  optionOf,
  optionStates,
  placeholders,
  resolved,
  sameEncoding,
  say,
  takenOf,
  textIn,
  validate,
  type Encoding,
  type FieldId,
  type Lock,
  type Rule,
  type Worked,
} from "./index.ts";

// ─────────────────────────────────────────────────────────────── walking the data

const options = FIELDS.flatMap((field) => (field.options ?? []).map((option) => ({ field, option })));
/** What every field, option and concept says it is. */
const definitions = [...FIELDS, ...options.map(({ option }) => option), ...CONCEPTS].map((d) => d.definition);
/** Every rule and lock, with who states it. */
const rules: [string, Rule][] = [
  ...FIELDS.flatMap((field) =>
    [...(field.applies ?? []), ...(field.requires ?? []), ...(field.recommends ?? [])].map((rule): [string, Rule] => [field.id, rule]),
  ),
  ...options.flatMap(({ field, option }) =>
    [...(option.requires ?? []), ...(option.recommends ?? []), ...(option.locks ?? []).flatMap((lock) => lock.when ?? [])].map((rule): [string, Rule] => [
      `${field.id}: ${option.id}`,
      rule,
    ]),
  ),
];
const locks: [string, Lock][] = options.flatMap(({ field, option }) => (option.locks ?? []).map((lock): [string, Lock] => [`${field.id}: ${option.id}`, lock]));
/** Every value worked out from other fields: each lock's, and what stands in for a field left unspecified. */
const worked: [string, FieldId, Worked][] = [
  ...locks.map(([who, lock]): [string, FieldId, Worked] => [`${who} locks`, lock.field, lock]),
  ...FIELDS.flatMap((field): [string, FieldId, Worked][] => (field.unset === undefined ? [] : [[`${field.id} unset`, field.id, field.unset]])),
];

describe("the manifests", () => {
  it("give every rule a reason and a source", () => {
    for (const [who, rule] of [...rules, ...locks]) {
      expect(rule.reason.length, who).toBeGreaterThan(3);
      expect(rule.cite.length, who).toBeGreaterThan(0);
    }
  });

  it("name only fields and options that exist in their rules, locks and stand-ins", () => {
    for (const [who, rule] of rules) {
      if ("field" in rule) {
        for (const id of [...(rule.in ?? []), ...(rule.notIn ?? [])]) expect(optionOf(rule.field, id), `${who}: ${rule.field} ${id}`).toBeDefined();
      } else expect(() => formulaFields(rule.formula), who).not.toThrow();
    }
    for (const [who, field, { value, formula }] of worked) {
      if (formula !== undefined) expect(() => formulaFields(formula), who).not.toThrow();
      else if (value === undefined) continue;
      else if (fieldOf(field).value === "choice") expect(optionOf(field, String(value)), `${who} ${field} as ${value}`).toBeDefined();
      else expect(typeof value, who).toBe("number");
    }
  });

  it("render every placeholder in every terminology", () => {
    const texts = [...rules, ...locks].map(([, r]) => r.reason).concat(definitions);
    for (const text of texts) for (const terminology of TERMINOLOGIES) expect(() => say(text, terminology), text).not.toThrow();
    expect(texts.some((text) => placeholders(text).length > 0)).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────── presets

describe("the presets", () => {
  it("are valid, with nothing to recommend (but on the DCDM, whose white isn't its projector's: SMPTE's own choice)", () => {
    for (const preset of PRESETS.filter(({ id }) => id !== "dcdm")) {
      const { issues } = validate(preset.values);
      expect(
        issues.map((issue) => say(issue.reason, "standard", preset.values)),
        preset.id,
      ).toEqual([]);
    }
  });

  it("never bring two locks that disagree, whatever single option is chosen", () => {
    for (const preset of PRESETS)
      for (const { field, option } of options) {
        const { issues } = validate(applyLocks({ ...preset.values, [field.id]: option.id }, field.id));
        expect(
          issues.filter((issue) => issue.kind === "conflict"),
          `${preset.id} with ${field.id} ${option.id}`,
        ).toEqual([]);
      }
  });
});

// ─────────────────────────────────────────────────────────────── reading an encoding

const with_ = (preset: string, changes: Partial<Encoding>): Encoding => ({ ...fromPreset(preset), ...changes });
const reasons = (values: Encoding, field?: FieldId) =>
  validate(values)
    .issues.filter((issue) => field === undefined || issue.field === field)
    .map((issue) => `${issue.level}: ${say(issue.reason, "standard", values)}`);

describe("reading an encoding", () => {
  it("locks what a colour space of its own fixes, and drops its white's luminance", () => {
    const jz = applyLocks(with_("srgb", { colourModel: "jzazbz" }));
    expect(jz.primaries).toBe("none");
    expect(jz.transferFunction).toBe("none");
    expect(jz.colourSpaceWhitePoint).toBe("d65");
    const v = validate(jz);
    expect(v.valid).toBe(true);
    expect(isAbsolute(jz)).toBe(true);
    expect(v.fields.colourSpaceWhiteLuminance.applies).toBe(false);
    expect(v.fields.primaries.lock?.by).toEqual({ field: "colourModel", option: "jzazbz" });
  });

  it("flags an RGB-based model with no RGB colour space, and a picture with no gamut", () => {
    const hsl = with_("srgb", { colourModel: "hsl", primaries: "none" });
    expect(reasons(hsl)).toEqual([
      "invalid: HSL is worked out from an additive RGB colour space: it needs colour primaries",
      "invalid: A picture's colour gamut is bounded by primaries: HSL has no colour primaries of its own, so the gamut has to name them",
    ]);
  });

  it("reads a field left unspecified as what stands in for it, as the calculations take it", () => {
    // A scene's diffuse white is its colour space white, BT.2408's 203 cd/m² where that is unset.
    expect(reasons(with_("acescg", { colourSpaceWhiteLuminance: null, adoptedWhiteLuminance: 100 }), "adoptedWhiteLuminance")).toEqual([
      "invalid: Scene-referred values put a perfect white diffuser at 1 (a luminance factor of unity)",
    ]);
    // An unset medium white stands in as the colour space white.
    expect(
      reasons(with_("srgb", { transferFunction: "linear", colourSpaceWhiteLuminance: 100, adoptedWhiteLuminance: 500, mediumWhiteLuminance: null })),
    ).toEqual(["invalid: Diffuse white can't be brighter than the medium white point luminance, the medium's brightest neutral"]);
    expect(sameEncoding(fromPreset("display-p3"), with_("display-p3", { digitalEncodingMethod: "continuous" }))).toBe(true);
    expect(reasons(with_("srgb", { mediumWhiteLuminance: Number.NaN }), "mediumWhiteLuminance")).toContain(
      "invalid: Medium white point luminance must be a number, in cd/m²",
    );
  });

  it("recommends against HSL on linear values", () => {
    expect(reasons(with_("srgb", { colourModel: "hsl", transferFunction: "linear" }))).toEqual([
      "unusual: HSL is worked out from non-linear RGB: on linear values its lightness and saturation are far from what the eye sees",
    ]);
  });

  it("drops the reference medium of a scene-referred encoding", () => {
    const v = validate(fromPreset("acescg"));
    for (const field of ["mediumWhiteLuminance", "mediumWhiteChromaticity", "mediumBlackLuminance", "colourGamut"] as const)
      expect(v.fields[field].applies, field).toBe(false);
    expect(validate(fromPreset("srgb")).fields.mediumWhiteLuminance.applies).toBe(true);
  });

  it("holds PQ to output-referred display light up to 10 000 cd/m²", () => {
    const pq = fromPreset("bt2100-pq");
    expect(isAbsolute(pq)).toBe(true);
    expect(validate(pq).fields.colourSpaceWhiteLuminance.lock?.value).toBe(10000);
    expect(reasons({ ...pq, mediumWhiteLuminance: 12000 })).toEqual(["invalid: PQ's signal ends at 10 000 cd/m²"]);
    expect(reasons({ ...pq, imageState: "scene-referred" })).toContain("invalid: PQ encodes absolute display light: output-referred");
  });

  it("takes a field the same read alone or with the rest, where a lock and a stand-in read each other", () => {
    // BT.2020 leaves both whites: the medium's stands in by the colour space's, which BT.1886 locks to the medium's.
    for (const { values } of PRESETS) {
      const taken = takenOf(values);
      for (const id of FIELD_IDS) expect(taken[id], id).toBe(resolved(values, id));
    }
  });

  it("puts HLG's reference white at 75 % signal through the display's EOTF", () => {
    const hlg = with_("bt2100-hlg", { mediumBlackLuminance: 0 });
    expect(validate(hlg).fields.adoptedWhiteLuminance.lock?.value).toBeCloseTo(203.15, 2);
    const brighter = applyLocks({ ...hlg, mediumWhiteLuminance: 2000 });
    expect(brighter.colourSpaceWhiteLuminance).toBe(2000);
    expect(resolved(brighter, "adoptedWhiteLuminance")).toBeGreaterThan(300);
    expect(validate({ ...hlg, imageState: "scene-referred" }).fields.adoptedWhiteLuminance.lock?.by).toEqual({ field: "imageState", option: "scene-referred" });
  });

  it("ties an SDR encoding's whites to its medium's", () => {
    const srgb = fromPreset("srgb");
    expect(reasons({ ...srgb, adoptedWhiteLuminance: 203 }, "adoptedWhiteLuminance")).toEqual([
      "invalid: sRGB has no headroom: diffuse white is the medium white point luminance",
      "invalid: Diffuse white can't be brighter than the medium white point luminance, the medium's brightest neutral",
    ]);
    expect(applyLocks({ ...srgb, mediumWhiteLuminance: 203 })).toMatchObject({ colourSpaceWhiteLuminance: 203, adoptedWhiteLuminance: 203 });
  });

  it("gives ICtCp the PQ its matrix is made for, and HSLuv BT.709's primaries", () => {
    expect(applyLocks(with_("acescg", { colourModel: "ictcp" })).transferFunction).toBe("pq");
    expect(applyLocks(with_("acescg", { colourModel: "hsluv" })).primaries).toBe("bt709");
  });

  it("takes a medium's white and gamut as numbers, as a display's are measured, its white inside its gamut", () => {
    // The Odyssey G93SC's, as its EDID declares them.
    const white = "0.3134 0.3291";
    const gamut = "0.6826 0.3066 0.2265 0.7304 0.1464 0.0478";
    const display = with_("bt2100-pq", { mediumWhiteChromaticity: white, colourGamut: gamut });
    // Its blue lies just outside BT.2020's.
    expect(reasons(display)).toEqual([
      "unusual: A colour gamut beyond the colour primaries needs negative values: only continuous and float encodings, and integers with a scaling of their own (scRGB's), carry them",
    ]);
    const figures = figuresOf(display);
    // The adapted white, unspecified, follows the medium's.
    expect([figures.medium.whitePoint, figures.seenAt]).toEqual([
      [0.3134, 0.3291],
      [0.3134, 0.3291],
    ]);
    expect(figures.gamut).toEqual({ red: [0.6826, 0.3066], green: [0.2265, 0.7304], blue: [0.1464, 0.0478] });
    expect(reasons(with_("bt2100-pq", { mediumWhiteChromaticity: "0.1 0.5", colourGamut: gamut }))).toContain(
      "invalid: The medium produces its white, so its colour gamut holds it: the medium white point chromaticity lies inside the gamut's primaries",
    );
    expect(reasons(with_("srgb", { mediumWhiteChromaticity: "0.5 0.6" }))).toEqual([
      "invalid: Medium white point chromaticity: (0.5, 0.6) is no real colour's chromaticity: x at least 0, y above 0, x + y at most 1",
    ]);
  });

  it("recommends against a gamut beyond the primaries where the encoding can't carry it", () => {
    expect(reasons(with_("srgb", { colourGamut: "bt2020" }))).toEqual([
      "unusual: A colour gamut beyond the colour primaries needs negative values: only continuous and float encodings, and integers with a scaling of their own (scRGB's), carry them",
    ]);
    for (const digitalEncodingMethod of ["half", "int16-scrgb"]) expect(reasons(with_("srgb", { colourGamut: "bt2020", digitalEncodingMethod }))).toEqual([]);
  });
});

describe("a field's options, chosen", () => {
  const status = (values: Encoding, field: FieldId) =>
    Object.fromEntries(optionStates(values, field).map(({ option, status }) => [option?.id ?? "unspecified", status]));

  it("greys what is locked, invalid or unusual", () => {
    const srgb = fromPreset("srgb");
    expect(status(srgb, "primaries")).toMatchObject({ bt709: "ok", none: "invalid", ap1: "unusual", p3: "ok" });
    expect(status(srgb, "colourModel")).toMatchObject({ rgb: "ok", jzazbz: "ok", ictcp: "ok", hsl: "ok" });
    expect(status(srgb, "transferFunction")).toMatchObject({ srgb: "ok", pq: "ok", acescct: "invalid", none: "invalid" });
    const jz = applyLocks(with_("srgb", { colourModel: "jzazbz" }));
    expect(status(jz, "primaries")).toMatchObject({ none: "ok", bt709: "locked", bt2020: "locked" });
    expect(new Set(Object.values(status(fromPreset("acescg"), "colourGamut")))).toEqual(new Set(["inapplicable"]));
  });
});

describe("choosing an option", () => {
  const moved = (before: Encoding, after: Encoding) => FIELD_IDS.filter((f) => after[f] !== before[f]);
  const invalid = (values: Encoding) =>
    validate(values)
      .issues.filter((issue) => issue.level === "invalid")
      .map((issue) => `${issue.kind} ${issue.field}`);

  it("moves the fields the choice locks, and only them", () => {
    const srgb = fromPreset("srgb");
    const oklch = choose(srgb, "colourModel", "oklch");
    // OKLCh is worked out from XYZ: no primaries, no transfer function are its. The medium stays
    // sRGB's: its gamut, "its colour primaries", becomes the primaries it had.
    expect(moved(srgb, oklch)).toEqual(["colourModel", "primaries", "transferFunction", "colourGamut"]);
    expect(oklch).toMatchObject({ primaries: "none", transferFunction: "none", colourGamut: "bt709" });
    expect(validate(oklch).valid).toBe(true);
    expect(moved(srgb, choose(srgb, "colourModel", "hsl"))).toEqual(["colourModel"]);
    // A model defined on one white has light of another adapted to it: ROMM RGB's, seen at D50, OKLCh's to D65.
    expect(choose(fromPreset("romm-rgb"), "colourModel", "oklch")).toMatchObject({
      colourSpaceWhitePoint: "d65",
      colourSpaceAdaptation: "bradford",
      adaptedWhiteChromaticity: "d50",
    });
    // PQ's signal 1 is 10 000 cd/m².
    expect(choose(srgb, "transferFunction", "pq").colourSpaceWhiteLuminance).toBe(10000);
  });

  it("moves what a moved field locks in turn", () => {
    const srgb = fromPreset("srgb");
    // sRGB's medium white is its colour space's white, and the white it is adapted to.
    const brighter = choose(srgb, "mediumWhiteLuminance", 100);
    expect(brighter).toMatchObject({ mediumWhiteLuminance: 100, colourSpaceWhiteLuminance: 100, adoptedWhiteLuminance: 100 });
    expect(validate(brighter).valid).toBe(true);
  });

  it("keeps a choice against a lock, flagged, and moves nothing back", () => {
    const jz = choose(fromPreset("srgb"), "colourModel", "jzazbz");
    const against = choose(jz, "primaries", "bt709");
    expect(against).toEqual({ ...jz, primaries: "bt709" });
    expect(invalid(against)).toEqual(["lock primaries"]);
  });

  it("keeps a choice the rules don't allow, flagged, and moves nothing the rules don't lock", () => {
    const acescg = fromPreset("acescg");
    const pq = choose(acescg, "transferFunction", "pq");
    expect(pq.imageState).toBe("scene-referred");
    expect(invalid(pq)).toContain("rule transferFunction");
  });

  it("leaves a conflict made earlier for you to resolve", () => {
    const conflict = choose(choose(fromPreset("srgb"), "colourModel", "jzazbz"), "primaries", "bt709");
    const later = choose(conflict, "colourGamut", "p3");
    expect(later).toEqual({ ...conflict, colourGamut: "p3" });
    expect(invalid(later)).toEqual(["lock primaries"]);
  });
});

describe("texts", () => {
  it("fall back to the standard term where a terminology has none", () => {
    expect(textIn(optionOf("primaries", "bt709")!.name, "resolve")).toBe("Rec.709");
    expect(textIn(fieldOf("mediumBlackLuminance").name, "aces")).toBe("medium black point luminance");
  });

  it("name the current option", () => {
    expect(say("{colourModel=} on {primaries=}", "standard", fromPreset("srgb"))).toBe("RGB on BT.709 primaries");
    expect(say("{colourModel=} on {primaries=}", "resolve", fromPreset("srgb"))).toBe("RGB on Rec.709");
    expect(say("{mediumWhiteLuminance=}", "standard", fromPreset("srgb"))).toBe("80 cd/m²");
  });
});

describe("the formula helpers", () => {
  it("tell gamuts apart", () => {
    // P3's red lies just outside BT.2020: −0.0016 of its red channel in BT.2020 RGB.
    expect(HELPERS.within("p3", "bt2020")).toBe(false);
    expect(HELPERS.within("bt709", "p3")).toBe(true);
    expect(HELPERS.within("bt2020", "bt709")).toBe(false);
    expect(HELPERS.within("bt2020", "none")).toBe(true);
    // Imaginary primaries, their blue below y = 0, lie within themselves, BT.2020 within theirs.
    expect(HELPERS.within("dwg", "dwg")).toBe(true);
    expect(HELPERS.within("ap0", "ap0")).toBe(true);
    expect(HELPERS.within("bt2020", "dwg")).toBe(true);
  });
});
