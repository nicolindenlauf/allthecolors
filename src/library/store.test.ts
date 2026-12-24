import { tare } from "@nico.lindenlauf/tare";
import { beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { displayKey } from "../sheet/display-settings.ts";
import { displayItem, resetSettings, writeSettings } from "../sheet/settings.ts";
import { DEFAULTS } from "./file.ts";
import { familyScope, itemScope, keyOf, LIBRARY_SCOPE } from "./paths.ts";
import { FAMILIES } from "./schema.ts";
import {
  addItem,
  differs,
  duplicateItem,
  exportLibrary,
  familyNow,
  importLibrary,
  itemNow,
  libraryNow,
  moveItem,
  nameNow,
  removeItem,
  resetPath,
  restoreItem,
  scopesOfItem,
  syncLibrary,
  takenOutBy,
  writeKey,
} from "./store.ts";

const pipe = (path: string) => keyOf("pipelines", "aces2", path);
const view = (path: string) => keyOf("views", "0", path);
/** The ACES 2.0 pipeline's name, as its values give it. */
const ACES_NAME = "ACEScg, in ACES 2.0 inverse, out ACES 2.0";
const MEDIUM_WHITE = "medium/mediumWhiteLuminance";
/** A file of one display: an encoding of its own, as a library file has it. */
const A_DISPLAY = {
  encodings: {
    "my-display": {
      name: "My display (peak 1000, SDR 150)",
      space: {
        colourModel: "rgb",
        primaries: "bt2020",
        colourSpaceWhitePoint: "d65",
        colourSpaceWhiteLuminance: 10000,
        transferFunction: "pq",
        digitalEncodingMethod: "int10-narrow",
      },
      state: { imageState: "output-referred", adoptedWhiteLuminance: 150 },
      viewing: { imageBackground: 5, surround: 5 },
      medium: { mediumWhiteLuminance: 1000, mediumWhiteChromaticity: "d65", mediumBlackLuminance: 0.0005, colourGamut: "p3" },
      note: "For the tests.",
    },
  },
};
const MINE = A_DISPLAY.encodings["my-display"];

beforeAll(() => tare.start({ storage: null }));
beforeEach(() => {
  tare.reset(LIBRARY_SCOPE);
  syncLibrary();
});

describe("the library in tare", () => {
  it("comes as its defaults, nothing kept", () => {
    const library = libraryNow();
    for (const family of FAMILIES) expect(Object.keys(library[family])).toEqual(Object.keys(DEFAULTS[family]));
    expect(library.views["0"]).toEqual({
      name: "",
      note: "",
      generator: "glasbey",
      pipeline: "aces2",
      output: "srgb",
      seedsIn: null,
      own: { seeds: {}, params: {} },
    });
    expect(differs(LIBRARY_SCOPE)).toBe(false);
  });

  it("resets a value, a group, an item", () => {
    const srgb = (path: string) => keyOf("encodings", "srgb", path);
    const start = libraryNow().encodings.srgb;
    writeKey(srgb(MEDIUM_WHITE), 90);
    writeKey(srgb("medium/mediumBlackLuminance"), 0.5);
    writeKey(srgb("name"), "Mine");
    expect(libraryNow().encodings.srgb).toMatchObject({ name: "Mine", encoding: { mediumWhiteLuminance: 90, mediumBlackLuminance: 0.5 } });
    expect(differs(srgb("medium"))).toBe(true);

    resetPath(srgb(MEDIUM_WHITE));
    expect(libraryNow().encodings.srgb.encoding).toMatchObject({ mediumWhiteLuminance: 80, mediumBlackLuminance: 0.5 });
    resetPath(srgb("medium"));
    expect(libraryNow().encodings.srgb).toMatchObject({ name: "Mine", encoding: { mediumBlackLuminance: start.encoding.mediumBlackLuminance } });
    expect(differs(srgb("medium"))).toBe(false);
    resetPath(itemScope("encodings", "srgb"));
    expect(libraryNow().encodings.srgb).toEqual(start);
    expect(differs(LIBRARY_SCOPE)).toBe(false);
  });

  it("reads a kept value that is none of its setting's as its default", () => {
    writeKey(keyOf("conversions", "relative-css4", "toneMapping"), "no-such-operator");
    writeKey(keyOf("encodings", "srgb", MEDIUM_WHITE), -5);
    expect(libraryNow().conversions["relative-css4"].choice.toneMapping).toBe("relative");
    expect(libraryNow().encodings.srgb.encoding.mediumWhiteLuminance).toBe(80);
  });

  it("copies an item after it, with its defaults those of the item it comes from, and takes it out as it is reset", () => {
    writeKey(pipe("output"), "eetf-css4");
    const id = duplicateItem("pipelines", "aces2");
    const library = libraryNow();
    expect(library.pipelines[id]).toMatchObject({ name: "ACES 2.0 (inverse input) (copy)", output: "eetf-css4" });
    expect(library.order.pipelines.indexOf(id)).toBe(library.order.pipelines.indexOf("aces2") + 1);

    resetPath(keyOf("pipelines", id, "output"));
    expect(libraryNow().pipelines[id].output).toBe("aces2");
    resetPath(itemScope("pipelines", id));
    expect(libraryNow().pipelines[id]).toBeUndefined();
    tare.undo(LIBRARY_SCOPE);
    expect(libraryNow().pipelines[id]?.name).toBe("ACES 2.0 (inverse input) (copy)");
  });

  it("leaves a copy of an unnamed item unnamed: its values name it, as the source's while they agree", () => {
    const id = duplicateItem("views", "0");
    const library = libraryNow();
    expect(library.views[id].name).toBe("");
    expect(nameNow("views", id)).toBe(nameNow("views", "0"));
    writeKey(keyOf("views", id, "output"), "bt2100-pq");
    expect(nameNow("views", id)).toMatch(/→ BT\.2100 PQ$/);
  });

  it("leaves a copy of an imported item unnamed once its name is reset, as a copy of a default item", () => {
    importLibrary({ encodings: { "my-display": MINE } }, "add");
    const copy = duplicateItem("encodings", "my-display");
    resetPath(keyOf("encodings", copy, "name"));
    expect(libraryNow().encodings[copy].name).toBe("");
  });

  it("names an item whose name is emptied by its values", () => {
    writeKey(pipe("name"), "");
    expect(nameNow("pipelines", "aces2")).toBe(ACES_NAME);
    expect(nameNow("views", "0")).toContain(`→ ${ACES_NAME} →`);
    writeKey(keyOf("encodings", "srgb", "name"), "");
    expect(nameNow("encodings", "srgb")).toBe("RGB on sRGB · output-referred · white 80 · 0.2–80 cd/m²");
  });

  it("copies a copy from the default item the first came from", () => {
    const first = duplicateItem("encodings", "bt2100-pq");
    writeKey(keyOf("encodings", first, MEDIUM_WHITE), 1400);
    const second = duplicateItem("encodings", first);
    expect(libraryNow().encodings[second]).toMatchObject({
      name: "BT.2100 PQ (copy) (copy)",
      encoding: { mediumWhiteLuminance: 1400 },
    });
    resetPath(keyOf("encodings", second, MEDIUM_WHITE));
    expect(libraryNow().encodings[second].encoding.mediumWhiteLuminance).toBe(1000);
  });

  it("lists a removed default item, brings it back as it was or as it comes", () => {
    const start = libraryNow().encodings["display-p3"];
    writeKey(keyOf("encodings", "display-p3", MEDIUM_WHITE), 250);
    removeItem("encodings", "display-p3");
    expect(libraryNow().encodings["display-p3"]).toBeUndefined();
    expect(libraryNow().removed.encodings).toEqual(["display-p3"]);
    expect(nameNow("encodings", "display-p3")).toBe("Display P3");
    restoreItem("encodings", "display-p3");
    expect(libraryNow().encodings["display-p3"].encoding.mediumWhiteLuminance).toBe(250);
    removeItem("encodings", "display-p3");
    resetPath(itemScope("encodings", "display-p3"));
    expect(libraryNow().encodings["display-p3"]).toEqual(start);
  });

  it("brings a removed item back with what it chose released where that was taken out since, as one change", () => {
    const mine = addItem("pipelines");
    writeKey(view("pipeline"), mine);
    removeItem("views", "0");
    removeItem("pipelines", mine);
    restoreItem("views", "0");
    expect(libraryNow().views["0"].pipeline).toBe("aces2");
    tare.undo("");
    expect(libraryNow().views["0"]).toBeUndefined();
  });

  it("gives a view a setting for each seed and parameter its generator's formula declares, grey and the formula's until set", () => {
    writeKey(keyOf("generators", "golden-angle", "formula"), '{"seeds": {"from": null, "to": null}}\nn == 0 ? from : to');
    writeKey(view("generator"), "golden-angle");
    syncLibrary();
    expect(libraryNow().items.views["0"].item).toMatchObject({ seedsIn: null, seeds: { from: null, to: null }, params: { N: null } });
    writeKey(view("params/N"), 12);
    writeKey(view("seeds/to"), [0.5, 0.2, 0.1]);
    expect(libraryNow().views["0"].own).toEqual({ seeds: { to: [0.5, 0.2, 0.1] }, params: { N: 12 } });
    expect(nameNow("views", "0")).toMatch(/\(to 0\.5 0\.2 0\.1, N 12\)$/);
    resetPath(view("seeds"));
    resetPath(view("params"));
    expect(libraryNow().views["0"].own).toEqual({ seeds: {}, params: {} });
  });

  it("keeps a value left unset in place, ignored: unset to everything reading it", () => {
    writeKey(view("generator"), "golden-angle");
    syncLibrary();
    writeKey(view("seeds/seed"), { value: [260, 50, 50], ignored: true });
    writeKey(keyOf("encodings", "srgb", MEDIUM_WHITE), { value: 400, ignored: true });
    const { item, kept } = libraryNow().items.views["0"];
    expect(item).toMatchObject({ seeds: { seed: null } });
    expect(kept).toMatchObject({ seeds: { seed: { value: [260, 50, 50], ignored: true } } });
    expect(libraryNow().views["0"].own.seeds).toEqual({});
    expect(libraryNow().encodings.srgb.encoding.mediumWhiteLuminance).toBeNull();
    // One that can't be left unset can't be ignored either: its default.
    writeKey(pipe("output"), { value: "eetf-css4", ignored: true });
    expect(libraryNow().pipelines.aces2.output).toBe("aces2");
  });

  it("starts as it was left: a copied view with a seed of its own, for an added generator's; a value left unset, ignored", async () => {
    const kept = new Map<string, string>();
    const storage = {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
      removeItem: (key: string) => void kept.delete(key),
      key: (index: number) => [...kept.keys()][index] ?? null,
      get length() {
        return kept.size;
      },
    };
    /** The page loaded: the library and what keeps it, from nothing but the storage. */
    const load = async () => {
      vi.resetModules();
      vi.doMock("@nico.lindenlauf/tare", async (original) => {
        const made = (await original<typeof import("@nico.lindenlauf/tare")>()).createTare();
        return { tare: made, setting: made.setting };
      });
      const { tare: page } = await import("@nico.lindenlauf/tare");
      const library = await import("./store.ts");
      page.start({ namespace: "test", storage });
      const leave = library.startLibrary();
      return { ...library, leave: () => (leave(), page.stop()) };
    };
    onTestFinished(() => {
      vi.doUnmock("@nico.lindenlauf/tare");
      vi.resetModules();
    });

    const before = await load();
    const generator = before.duplicateItem("generators", "golden-angle");
    before.writeKey(keyOf("generators", generator, "formula"), '{"seeds": {"accent": null}}\naccent');
    const id = before.duplicateItem("views", "0");
    before.writeKey(keyOf("views", id, "generator"), generator);
    before.writeKey(keyOf("views", id, "seeds/accent"), [0.5, 0.2, 260]);
    before.writeKey(keyOf("encodings", "srgb", MEDIUM_WHITE), { value: 80, ignored: true });
    const left = before.libraryNow().views[id];
    before.leave();

    const after = await load();
    expect(after.libraryNow().views[id]).toEqual(left);
    expect(after.differs(keyOf("views", id, "seeds/accent"))).toBe(true);
    expect(after.libraryNow().items.encodings.srgb.kept).toMatchObject({ medium: { mediumWhiteLuminance: { value: 80, ignored: true } } });
    after.leave();
  });

  it("hears what an item's name is made of, on to the end: a view, its pipeline's conversions", () => {
    expect(scopesOfItem("views", "0")).toContain(familyScope("conversions"));
  });

  it("gives an item, a family's names and your display as the same objects until what they are made of changes", () => {
    const reads = {
      view: () => itemNow("views", "0"),
      encoding: () => itemNow("encodings", "srgb"),
      encodings: () => familyNow("encodings"),
      yours: displayItem,
    };
    type Read = keyof typeof reads;
    const renewed = (change: () => void): Read[] => {
      const before = Object.entries(reads).map(([name, read]) => [name as Read, read()] as const);
      change();
      syncLibrary();
      return before.filter(([name, was]) => reads[name]() !== was).map(([name]) => name);
    };
    expect(renewed(() => writeKey(keyOf("conversions", "relative-css4", "toneMapping"), "aces2"))).toEqual([]);
    expect(renewed(() => writeKey(keyOf("encodings", "srgb", MEDIUM_WHITE), 90))).toEqual(["encoding"]);
    expect(renewed(() => writeKey(keyOf("encodings", "srgb", "name"), "Mine"))).toEqual(["encoding", "encodings"]);
    // A view's settings are its generator's formula's to say.
    expect(renewed(() => writeKey(keyOf("generators", "glasbey", "formula"), '{"seeds": {"accent": null}}\naccent'))).toEqual(["view"]);
    expect(renewed(() => writeSettings([[displayKey("display"), "display-p3"]]))).toEqual(["yours"]);
    resetSettings(displayKey("display"));
  });

  it("moves an item past the next one shown", () => {
    const second = duplicateItem("encodings", "srgb");
    const third = duplicateItem("encodings", second);
    removeItem("encodings", second);
    moveItem("encodings", third, -1);
    expect(Object.keys(libraryNow().encodings).slice(0, 2)).toEqual([third, "srgb"]);
    resetPath(familyScope("encodings"));
    expect(Object.keys(libraryNow().encodings)).toEqual(Object.keys(DEFAULTS.encodings));
  });

  it("adds an item last: the family's first default as it comes, unnamed, its name reset to none", () => {
    const start = libraryNow().pipelines.aces2;
    writeKey(pipe("output"), "relative-css4");
    const id = addItem("pipelines");
    const library = libraryNow();
    expect(library.order.pipelines.at(-1)).toBe(id);
    // The first default as it comes, not as it was changed.
    expect(library.pipelines[id]).toEqual({ ...start, name: "" });
    expect(nameNow("pipelines", id)).toBe(ACES_NAME);
    writeKey(keyOf("pipelines", id, "name"), "Mine");
    resetPath(keyOf("pipelines", id, "name"));
    expect(libraryNow().pipelines[id].name).toBe("");
    resetPath(itemScope("pipelines", id));
    expect(libraryNow().pipelines[id]).toBeUndefined();
  });

  it("adds a function as newFunction(c) = c, and copies one, each called what no other is", () => {
    const fn = (id: string) => libraryNow().functions[id];
    const first = addItem("functions");
    expect(fn(first)).toEqual({ name: "", note: "", definition: "newFunction(c) = c" });
    const second = addItem("functions");
    expect(fn(second).definition).toBe("newFunction2(c) = c");
    const copy = duplicateItem("functions", "rotate-hue");
    expect(fn(copy).definition).toBe("rotateHue2(c, degrees) = withHue(c, hue(c) + degrees)");
    expect(nameNow("functions", copy)).toBe("rotateHue2(c, degrees)");
    expect(Object.keys(libraryNow().functions)).toEqual(["argmax", "bitrev", "rotate-hue", copy, first, second]);
    // Undo takes the copy out as one change.
    tare.undo("");
    expect(fn(copy)).toBeUndefined();
  });

  it("knows which resets take out items added (so the page asks first), and which don't", () => {
    const pipeline = addItem("pipelines");
    const encoding = duplicateItem("encodings", "bt2100-pq");
    const ids = (path: string) => takenOutBy(path).map(({ id }) => id);
    expect(ids(itemScope("pipelines", pipeline))).toEqual([pipeline]);
    expect(ids(familyScope("pipelines"))).toEqual([pipeline]);
    expect(ids(LIBRARY_SCOPE)).toEqual([pipeline, encoding]);
    expect(takenOutBy(itemScope("encodings", encoding))[0]).toMatchObject({ family: "encodings", name: "BT.2100 PQ (copy)" });
    // A value of it, a default item, a default item removed: nothing taken out.
    expect(ids(keyOf("pipelines", pipeline, "output"))).toEqual([]);
    expect(ids(itemScope("pipelines", "aces2"))).toEqual([]);
    removeItem("encodings", "display-p3");
    expect(ids(itemScope("encodings", "display-p3"))).toEqual([]);
    // One taken out already: nothing more to take, and nothing kept of it.
    removeItem("pipelines", pipeline);
    expect(ids(familyScope("pipelines"))).toEqual([]);
    expect(differs(familyScope("pipelines"))).toBe(false);
  });
});

describe("views in slots", () => {
  const slots = () => Object.keys(libraryNow().views);

  it("adds and copies a view into the first empty slot, leaving the others where they are", () => {
    expect([duplicateItem("views", "0"), duplicateItem("views", "0")]).toEqual(["1", "2"]);
    removeItem("views", "1");
    expect(slots()).toEqual(["0", "2"]);
    expect(addItem("views")).toBe("1");
    // The slot of the view the library comes with, emptied: a copy there is that view, the copy's values over it.
    writeKey(keyOf("views", "2", "output"), "bt2100-pq");
    removeItem("views", "0");
    expect(slots()).toEqual(["1", "2"]);
    expect(duplicateItem("views", "2")).toBe("0");
    expect(libraryNow().views["0"].output).toBe("bt2100-pq");
    expect(exportLibrary().views!["0"]).toEqual({ output: "bt2100-pq" });
  });

  it("moves a view into the slot beside it, the view there into its own, as one change", () => {
    const copy = duplicateItem("views", "0");
    writeKey(keyOf("views", copy, "generator"), "golden-angle");
    const [first, second] = [libraryNow().views["0"], libraryNow().views[copy]];
    moveItem("views", copy, -1);
    expect([libraryNow().views["0"], libraryNow().views[copy]]).toEqual([second, first]);
    // Into an empty one: its own left empty.
    moveItem("views", "1", 1);
    expect(slots()).toEqual(["0", "2"]);
    expect(libraryNow().views["2"]).toEqual(first);
    tare.undo("");
    expect(slots()).toEqual(["0", "1"]);
  });

  it("takes a file's views into the slots it names, and only slot numbers", () => {
    importLibrary({ views: { "3": { generator: "golden-angle", pipeline: "aces2", output: "srgb" } } }, "add");
    expect(slots()).toEqual(["0", "3"]);
    expect(exportLibrary().views).toEqual({ "3": { generator: "golden-angle", pipeline: "aces2", output: "srgb" } });
    for (const id of ["one", "01", "-1"])
      expect(() => importLibrary({ views: { [id]: {} } }, "add")).toThrow(new RegExp(`views/${id}: an id is the number of its slot`));
  });
});

describe("choices of items", () => {
  it("go back to their default as the item chosen is taken out, in the same change", () => {
    const mine = addItem("pipelines");
    writeKey(view("pipeline"), mine);
    expect(libraryNow().views["0"].pipeline).toBe(mine);
    removeItem("pipelines", mine);
    expect(libraryNow().views["0"].pipeline).toBe("aces2");
    // One undo brings the item and the choice back.
    tare.undo("");
    expect(libraryNow().pipelines[mine]).toBeDefined();
    expect(libraryNow().views["0"].pipeline).toBe(mine);
  });

  it("are the family's first item there where the default is taken out too", () => {
    addItem("pipelines");
    removeItem("pipelines", "aces2");
    const { order, pipelines } = libraryNow();
    expect(libraryNow().views["0"].pipeline).toBe(order.pipelines.find((id) => pipelines[id] !== undefined));
    // Taken out by a reset (an added generator's scope), the same.
    const generator = addItem("generators");
    writeKey(view("generator"), generator);
    resetPath(itemScope("generators", generator));
    expect(libraryNow().views["0"].generator).toBe("glasbey");
  });

  it("outside the library (your display) are released as a view's are", () => {
    const KEY = displayKey("display");
    const yours = () => displayItem().display as string;
    resetSettings(KEY);
    const first = yours();
    const mine = addItem("encodings");
    writeSettings([[KEY, mine]]);
    removeItem("encodings", mine);
    expect(yours()).toBe(first);
    removeItem("encodings", first);
    expect(libraryNow().encodings[yours()]).toBeDefined();
    // Reset to its default, taken out: released again.
    resetSettings(KEY);
    expect(libraryNow().encodings[yours()]).toBeDefined();
  });

  it("go back to unset where that is their default (a view's seeds' encoding)", () => {
    const mine = addItem("encodings");
    writeKey(view("seedsIn"), mine);
    removeItem("encodings", mine);
    expect(libraryNow().views["0"].seedsIn).toBeNull();
  });

  it("of an item that isn't there are released however they came", () => {
    writeKey(view("output"), "my-display");
    syncLibrary();
    expect(libraryNow().views["0"].output).toBe("srgb");
  });
});

describe("importing a file", () => {
  it("adds its items, keeping what is there, the file's values their defaults, as one change", () => {
    const mine = duplicateItem("encodings", "display-p3");
    writeKey(pipe("output"), "relative-css4");
    const before = libraryNow().order.encodings;
    importLibrary(A_DISPLAY, "add");
    const library = libraryNow();
    expect(library.encodings["my-display"]).toMatchObject({
      name: "My display (peak 1000, SDR 150)",
      encoding: {
        colourModel: "rgb",
        primaries: "bt2020",
        transferFunction: "pq",
        mediumWhiteLuminance: 1000,
        mediumBlackLuminance: 0.0005,
        adoptedWhiteLuminance: 150,
        colourGamut: "p3",
        ambientIlluminance: null,
      },
    });
    // What was there stays: the copy, the change, the order (the new one after it).
    expect(library.encodings[mine]).toBeDefined();
    expect(library.pipelines.aces2.output).toBe("relative-css4");
    expect(library.order.encodings).toEqual([...before, "my-display"]);
    // Its values reset to the file's, as a copy's of it do.
    writeKey(keyOf("encodings", "my-display", MEDIUM_WHITE), 400);
    resetPath(keyOf("encodings", "my-display", MEDIUM_WHITE));
    expect(libraryNow().encodings["my-display"].encoding.mediumWhiteLuminance).toBe(1000);
    const copy = duplicateItem("encodings", "my-display");
    removeItem("encodings", "my-display");
    writeKey(keyOf("encodings", copy, MEDIUM_WHITE), 400);
    resetPath(keyOf("encodings", copy, MEDIUM_WHITE));
    expect(libraryNow().encodings[copy].encoding.mediumWhiteLuminance).toBe(1000);
  });

  it("is undone as one change", () => {
    importLibrary(A_DISPLAY, "add");
    expect(libraryNow().encodings["my-display"]).toBeDefined();
    tare.undo(LIBRARY_SCOPE);
    expect(libraryNow().encodings["my-display"]).toBeUndefined();
    expect(differs(LIBRARY_SCOPE)).toBe(false);
  });

  it("makes an item of an id there already the file's, where it was", () => {
    importLibrary(A_DISPLAY, "add");
    const last = duplicateItem("encodings", "srgb");
    const order = libraryNow().order.encodings;
    const darker = { encodings: { "my-display": { ...MINE, name: "Darker" } } };
    importLibrary(darker, "add");
    expect(libraryNow().encodings["my-display"].name).toBe("Darker");
    expect(libraryNow().order.encodings).toEqual(order);
    expect(libraryNow().encodings[last]).toBeDefined();
  });

  it("replacing, makes the library the file's, what it doesn't say as the library comes", () => {
    const comes = libraryNow();
    const mine = duplicateItem("encodings", "srgb");
    const pipeline = addItem("pipelines");
    writeKey(pipe("output"), "relative-css4");
    writeKey(keyOf("encodings", "srgb", "viewing/surround"), 2);
    importLibrary({ encodings: { "my-display": MINE, srgb: { name: "First" }, scrgb: null } }, "replace");
    const library = libraryNow();
    // A default item: the one the library comes with, the file's over it.
    expect(library.encodings.srgb).toEqual({ ...comes.encodings.srgb, name: "First" });
    expect(library.encodings.scrgb).toBeUndefined();
    expect(library.encodings[mine]).toBeUndefined();
    expect(library.pipelines[pipeline]).toBeUndefined();
    expect(library.pipelines.aces2).toEqual(comes.pipelines.aces2);
    // The library's own in their order, the added after.
    expect(Object.keys(library.encodings)).toEqual([...Object.keys(comes.encodings).filter((id) => id !== "scrgb"), "my-display"]);
  });

  it("adding, makes a default item the one it comes as with the file's over it", () => {
    const comes = libraryNow().encodings.srgb;
    writeKey(keyOf("encodings", "srgb", "viewing/surround"), 2);
    writeKey(pipe("output"), "relative-css4");
    importLibrary({ encodings: { srgb: { name: "Mine", viewing: { ambientIlluminance: null } } } }, "add");
    const library = libraryNow();
    expect(library.encodings.srgb).toEqual({ ...comes, name: "Mine", encoding: { ...comes.encoding, ambientIlluminance: null } });
    expect(library.pipelines.aces2.output).toBe("relative-css4");
  });

  it("takes out only an item the library comes with (null)", () => {
    expect(() => importLibrary({ encodings: { mine: null } }, "add")).toThrow(/encodings\/mine: only an item the library comes with/);
    importLibrary({ encodings: { scrgb: null } }, "add");
    expect(libraryNow().encodings.scrgb).toBeUndefined();
  });

  it("is exported as what differs from the library as it comes", () => {
    expect(exportLibrary()).toEqual({});
    const id = addItem("generators");
    writeKey(pipe("output"), "relative-css4");
    writeKey(keyOf("encodings", "srgb", "viewing/ambientIlluminance"), null);
    writeKey(keyOf("encodings", "srgb", "name"), "");
    removeItem("encodings", "scrgb");
    const file = exportLibrary();
    expect(file.pipelines).toEqual({ aces2: { output: "relative-css4" } });
    // Unset, and an empty name: said, as leaving them out would leave the defaults.
    expect(file.encodings).toEqual({ srgb: { name: "", viewing: { ambientIlluminance: null } }, scrgb: null });
    // An added item, all of it.
    expect(Object.keys(file.generators!)).toEqual([id]);
    expect(file.generators![id]).toMatchObject({ formula: expect.anything(), note: expect.any(String) });
    expect(file.views).toBeUndefined();
  });

  it("is exported with all of a family whose items were moved, and taken back in that order", () => {
    moveItem("encodings", "display-p3", -1);
    // A copy goes after what it was copied from: moved too.
    duplicateItem("encodings", "srgb");
    const file = exportLibrary();
    const order = libraryNow().order.encodings;
    expect(Object.keys(file.encodings!)).toEqual(order);
    expect(file.encodings!.srgb).toEqual({});
    tare.reset(LIBRARY_SCOPE);
    importLibrary(JSON.parse(JSON.stringify(file)), "replace");
    expect(libraryNow().order.encodings).toEqual(order);
    expect(exportLibrary()).toEqual(file);
  });

  it("takes an export back in as it was, added items too", () => {
    const id = duplicateItem("generators", "glasbey");
    writeKey(pipe("output"), "relative-css4");
    writeKey(view("generator"), id);
    syncLibrary();
    writeKey(view("params/k"), 12);
    writeKey(view("seeds/seed"), [0.5, 0.2, 0.1]);
    removeItem("encodings", "scrgb");
    const data = JSON.parse(JSON.stringify(exportLibrary()));
    tare.reset(LIBRARY_SCOPE);
    expect(libraryNow().generators[id]).toBeUndefined();
    importLibrary(data, "replace");
    expect(exportLibrary()).toEqual(data);
    expect(libraryNow().generators[id].name).toBe("Glasbey (copy)");
    expect(libraryNow().views["0"].own).toEqual({ seeds: { seed: [0.5, 0.2, 0.1] }, params: { k: 12 } });
    expect(libraryNow().encodings.scrgb).toBeUndefined();
  });

  it("takes an item back in with its formula emptied, empty", () => {
    const id = duplicateItem("generators", "glasbey");
    writeKey(keyOf("generators", id, "formula"), "");
    const data = JSON.parse(JSON.stringify(exportLibrary()));
    tare.reset(LIBRARY_SCOPE);
    importLibrary(data, "replace");
    expect(exportLibrary()).toEqual(data);
  });

  it("exports a value left unset as ignored, and takes it back so", () => {
    writeKey(view("params/k"), { value: 12, ignored: true });
    writeKey(keyOf("encodings", "srgb", MEDIUM_WHITE), { value: 400, ignored: true });
    const data = JSON.parse(JSON.stringify(exportLibrary()));
    expect(data.views["0"].params.k).toEqual({ value: 12, ignored: true });
    expect(data.encodings.srgb.medium.mediumWhiteLuminance).toEqual({ value: 400, ignored: true });
    tare.reset(LIBRARY_SCOPE);
    importLibrary(data, "replace");
    expect(exportLibrary()).toEqual(data);
  });

  it("takes a choice left unset in as choosing nothing, whatever it kept ignored", () => {
    expect(() => importLibrary({ views: { "0": { seedsIn: { value: "gone", ignored: true } } } }, "add")).not.toThrow();
  });

  it("takes nothing in where anything is wrong, and says all of it", () => {
    const bad = {
      encodings: { "my-display": { ...MINE, state: { imageState: "nowhere", peak: 5 } } },
      views: { "1": { generator: "gone", pipeline: "aces2", output: "my-display" } },
      displays: {},
    };
    expect(() => importLibrary(bad, "add")).toThrow(/4 problems/);
    expect(() => importLibrary(bad, "add")).toThrow(/encodings\/my-display\/state\/imageState: "nowhere" is not one of/);
    expect(() => importLibrary(bad, "add")).toThrow(/encodings\/my-display\/state\/peak: no such setting/);
    expect(() => importLibrary(bad, "add")).toThrow(/views\/1\/generator: no generator "gone"/);
    expect(() => importLibrary(bad, "add")).toThrow(/displays: no such family/);
    expect(differs(LIBRARY_SCOPE)).toBe(false);
  });
});
