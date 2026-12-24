/**
 * Converting between colour image encodings: the steps between decoding one and encoding the other
 * (chromatic adaptation, viewing condition compensation, tone mapping, gamut mapping), and the
 * conversions a pipeline makes. The
 * operators performing the steps are building blocks (blocks/), each saying, by its rules, between
 * which encodings it works; a conversion of the library chooses one per step, and hop.ts runs them.
 */
import { fromPicture, toPicture, type Operator } from "../../blocks/define.ts";
import { OPERATORS } from "../../blocks/registry.ts";
import type { Hop, Step, StepId } from "./types.ts";

export const STEPS: Step[] = [
  {
    id: "chromaticAdaptation",
    name: { standard: "chromatic adaptation", aces: "chromatic adaptation", ocio: "white point adaptation", resolve: "White Point Adaptation" },
    definition:
      "Predicting the colour that looks the same to an observer adapted to the other encoding's white, as the eye adapts: from the adopted white of the one converted from to that of the one converted to, by a chromatic adaptation transform (Bradford, CAT16, CAT02), which is linear and exact.",
    cite: [
      { source: "cie15", secondHand: true },
      { source: "icc", at: "Annex E" },
      { source: "cieIlv" },
      { source: "cie248", secondHand: true },
      { source: "li2017", at: "3.6" },
    ],
  },
  {
    id: "appearance",
    name: { standard: "viewing condition compensation" },
    definition:
      "Predicting the colour that looks the same in the viewing environment of the encoding converted to as the colour does in that of the one converted from: the light around an image (its background and the room's) and the white the observer adapts to change how light, contrasty and colourful it looks. By a colour appearance model (CAM16), or not at all.",
    applies: [
      fromPicture(
        "Matched between pictures, each meant to be seen in its reference viewing environment: from a scene, colour rendering (tone mapping) makes the look",
        [{ source: "iso22028_1", at: "3.11" }],
      ),
      toPicture("Matched between pictures, each meant to be seen in its reference viewing environment: into a scene, nothing is seen", [
        { source: "iso22028_1", at: "3.11" },
      ]),
    ],
    cite: [
      {
        source: "iso22028_1",
        at: "3.9, 3.11, note 1",
        verify: "That colour rendering's parts include compensating for differences in the input and output viewing conditions.",
      },
      { source: "li2017", at: "Appendix A" },
    ],
  },
  {
    id: "toneMapping",
    name: { standard: "tone mapping", aces: "tonescale", resolve: "Tone Mapping" },
    definition:
      "Mapping luminance from the range of the one converted from into the range of the one converted to. Part of colour rendering, where ISO 22028-1 calls it the tone scale; between displays, display mapping.",
    cite: [
      { source: "bt2390", at: "5.4" },
      { source: "iso22028_1", at: "3.11 and its note 1, 3.12" },
    ],
  },
  {
    id: "gamutMapping",
    name: { standard: "gamut mapping", aces: "gamut compression", resolve: "Gamut Mapping" },
    definition: "Bringing colours inside the colour gamut of the reference medium converted to, on colorimetry already adjusted for the viewing conditions.",
    applies: [toPicture("Only a picture has a reference medium and so a gamut to map into", [{ source: "iso22028_1", at: "3.9, note 2" }])],
    cite: [{ source: "iso22028_1", at: "3.22" }],
  },
];

export const HOPS: Hop[] = [
  {
    id: "input",
    name: { standard: "input conversion", aces: "input transform", ocio: "input colour space", resolve: "Input Color Space" },
    definition: "The seeds' colour image encoding into the working encoding.",
    exactOnly: false,
    cite: [{ source: "iso22028_1", at: "3.12" }, { source: "resolve" }],
  },
  {
    id: "output",
    name: { standard: "output conversion", aces: "output transform", ocio: "display view transform", resolve: "Output Color Space" },
    definition: "The working encoding into the output encoding: colour rendering, where it goes from scene to picture.",
    exactOnly: false,
    cite: [{ source: "iso22028_1", at: "3.11" }, { source: "resolve" }],
  },
  {
    id: "display",
    name: { standard: "display conversion" },
    definition: "The output encoding into your display's: what your display makes of the output.",
    exactOnly: false,
    cite: [{ source: "csshdr" }],
  },
  {
    id: "exact",
    name: { standard: "exact conversion" },
    definition:
      "Between encodings where nothing is to change but the numbers: a colour in another colour model of its own encoding (hue(), withHue(), a colour a formula gives), a seed typed in another, light measured where a method measures it (ΔE ITP's ICtCp, Glasbey et al.'s CIELAB). Exact operators only, so it goes there and back; no setting chooses them.",
    exactOnly: true,
    cite: [{ source: "iso22028_1", at: "3.14" }],
  },
];

export const stepOf = (id: string) => STEPS.find((s) => s.id === id);
export const hopOf = (id: string) => {
  const hop = HOPS.find((h) => h.id === id);
  if (hop === undefined) throw new Error(`no conversion ${id}`);
  return hop;
};
/** The operators of a step: those performing it as their own. */
export const operatorsFor = (step: StepId): Operator[] => OPERATORS.all.filter((o) => o.performs[0] === step);
