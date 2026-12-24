/**
 * The library as it comes, read for the tests as the sheet reads it, its functions bound as the
 * formulas call them; and the tests' library: that with the items the tests are made of beside it
 * (test-library.json: encodings and pipelines the app doesn't come with, as none is a standard's),
 * and an HDR OLED set up as KDE sets one (BT.2100 PQ, peak 1000 cd/m², SDR white 150, a P3 gamut),
 * the display HDR here is checked on.
 */
import { bindFunctions } from "../formulas/index.ts";
import { definitionOf, perFamily, type Library } from "../library/families.ts";
import { DEFAULTS, readLibrary } from "../library/file.ts";
import { FAMILIES } from "../library/schema.ts";
import { fromPreset, type Encoding } from "./encodings/index.ts";
import OWN from "./test-library.json";

export const HDR_OLED: Encoding = {
  ...fromPreset("bt2100-pq"),
  mediumWhiteLuminance: 1000,
  mediumBlackLuminance: 0.0005,
  adoptedWhiteLuminance: 150,
  colourGamut: "p3",
};

/** A library file's items, as the sheet reads them; it must be right. */
const libraryOf = (file: object): Library => {
  const { items, problems } = readLibrary(file, () => null);
  if (problems.length > 0) throw new Error(`The tests' library isn't right: ${JSON.stringify(problems)}`);
  const library = perFamily(() => ({})) as Library;
  for (const { family, id, item } of items) (library[family] as Record<string, unknown>)[id] = definitionOf(family).value(item);
  return library;
};

/** The library as it comes. */
export const DEFAULT_LIBRARY = libraryOf(DEFAULTS);

/** The library's file, the tests' own items beside its own. */
export const TEST_FILE = Object.fromEntries(
  FAMILIES.map((family) => [family, { ...DEFAULTS[family], ...(OWN as Partial<typeof DEFAULTS>)[family] }]),
) as typeof DEFAULTS;

/** The same, read, and the HDR OLED among them. */
export const TEST_LIBRARY: Library = (() => {
  const library = libraryOf(TEST_FILE);
  library.encodings["hdr-oled"] = { name: "HDR OLED (peak 1000, SDR 150)", note: "For the tests.", encoding: HDR_OLED };
  return library;
})();

/** A pipeline of the tests' library: its working encoding, and its conversions' operators. */
export const pipelineOf = (id: string) => {
  const { working, input, output } = TEST_LIBRARY.pipelines[id];
  return {
    working: TEST_LIBRARY.encodings[working].encoding,
    input: TEST_LIBRARY.conversions[input].choice,
    output: TEST_LIBRARY.conversions[output].choice,
  };
};

/** Its functions, bound as the sheet binds them. */
export const TEST_FUNCTIONS = bindFunctions(Object.values(DEFAULT_LIBRARY.functions).map((f) => f.definition));
