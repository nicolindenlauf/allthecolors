/**
 * Colours as the formulas and seeds give them: numbers in a colour image encoding, as many as its
 * colour model has (its colour space, image state, viewing environment and medium: encodings/), parsed,
 * printed and converted. A colour's light is what its encoding decodes it to (absolute XYZ, cd/m², not
 * adapted); between encodings, colours go through a conversion (encodings/hop.ts): seeds into the
 * working encoding by the pipeline's input conversion, a colour into another colour model of its own
 * encoding by the exact conversion.
 */
import { COLOUR_MODELS, OPERATORS, PRIMARIES, TRANSFER_FUNCTIONS } from "../blocks/registry.ts";
import type { Numbers } from "./chain/chain.ts";
import { rendered } from "./chain/space.ts";
import {
  PRESETS,
  capital,
  channelsOf,
  checkHop,
  figuresOf,
  encode,
  greyOf,
  hopOf,
  hueIndexOf,
  intern,
  encodingKey,
  sameEncoding,
  planHop,
  say,
  settle,
  turn,
  validate,
  type Conversion,
  type Encoding,
  type HopChoice,
  type HopId,
} from "./encodings/index.ts";
import { xyToXYZ } from "./linear.ts";
import type { Described } from "./described.ts";
import * as ColorJs from "colorjs.io/fn";

// Color.js parses CSS colours (its types allow null coordinates, CSS's none: mapped to 0 here).
// oxlint-disable-next-line typescript/no-explicit-any
const C: any = ColorJs;
// Its tree-shakeable API parses only the spaces registered: every one it has, so any colour CSS
// names is taken in (those the app has no encoding for as OKLCh, see cssSeed).
for (const space of Object.values(C) as { id?: unknown; coords?: unknown }[])
  if (space !== null && typeof space === "object" && typeof space.id === "string" && typeof space.coords === "object")
    try {
      C.ColorSpace.register(space);
    } catch {
      // Registered already (convert.ts's, or another module's).
    }

// ─────────────────────────────────────────────────────────────── encodings

// One object per distinct encoding, and whether two are the same: the encodings' own (intern.ts).
export { intern, encodingKey, sameEncoding } from "./encodings/index.ts";

/** The colour models, in the manifest's order. */
const MODEL_KEYS = COLOUR_MODELS.ids;
export const modelName = (model: string) => COLOUR_MODELS.get(model)?.name.standard ?? model;
/** Whether a model is worked out from RGB primaries (its numbers differ from one RGB space to another). */
const usesPrimaries = (model: string) => COLOUR_MODELS.get(model)?.of === "rgb";

/** The encoding a space's name gives; null for none. */
export const spaceEncoding = (key: string): Encoding | null => PRESETS.find((p) => p.id === key.toLowerCase())?.values ?? null;
/** The space colours are given on where text names none: sRGB, as CSS has it. */
const DEFAULT_SPACE = "srgb";

const withModels = new Map<string, Encoding>();
/** An encoding with another colour model, the rest as near as the manifests allow (settle). */
export const withModel = (e: Encoding, model: string): Encoding => {
  if (e.colourModel === model) return intern(e);
  const key = `${encodingKey(e)}|${model}`;
  let made = withModels.get(key);
  if (made === undefined) withModels.set(key, (made = intern(settle({ ...e, colourModel: model }, ["colourModel"]))));
  return made;
};
/** A model on a named space (sRGB where none is named). */
export const encodingOn = (model: string, space: string = DEFAULT_SPACE): Encoding | null => {
  const base = spaceEncoding(space);
  return base === null || !MODEL_KEYS.includes(model) ? null : withModel(base, model);
};

/** The name of the space an encoding's RGB is on: a preset's whose primaries, white and transfer
 * function it has, else theirs. */
const spaceName = (e: Encoding): string => {
  const same = PRESETS.find(
    (p) => p.values.primaries === e.primaries && p.values.colourSpaceWhitePoint === e.colourSpaceWhitePoint && p.values.transferFunction === e.transferFunction,
  );
  if (same !== undefined) return same.name;
  return `${PRIMARIES.get(e.primaries)?.name.standard ?? e.primaries}, ${TRANSFER_FUNCTIONS.get(e.transferFunction)?.name.standard ?? e.transferFunction}`;
};
/** An encoding as a label: "OKLCh", "HSL on sRGB", "RGB on DaVinci WG / Intermediate (working)", the
 * working encoding given. */
export const encodingName = (e: Encoding, working?: Encoding): string => {
  const model = modelName(String(e.colourModel));
  const marked = working !== undefined && sameEncoding(e, working) ? " (working)" : "";
  return usesPrimaries(String(e.colourModel)) ? `${model} on ${spaceName(e)}${marked}` : `${model}${marked}`;
};

// ─────────────────────────────────────────────────────────────── conversions

/** Why an encoding is not valid (its invalid issues, in words); null where it is. */
const reasonsOf = new WeakMap<Encoding, string | null>();
export const invalidReasons = (e: Encoding): string | null => {
  const own = intern(e);
  if (!reasonsOf.has(own)) {
    const reasons = [
      ...new Set(
        validate(own)
          .issues.filter((i) => i.level === "invalid")
          .map((i) => say(i.reason, "standard", own)),
      ),
    ];
    reasonsOf.set(own, reasons.length ? reasons.join("; ") : null);
  }
  return reasonsOf.get(own)!;
};
/** Why an encoding breaking the manifests' rules stops what reads it, in a sentence; null where it is
 * valid. `what`: whose encoding it is ("The working encoding"). */
export const invalidText = (e: Encoding, what: string): string | null => {
  const reasons = invalidReasons(e);
  return reasons === null ? null : `${what} (${encodingName(e)}) isn't valid: ${reasons}`;
};
/** Nothing converts from or to an encoding breaking the manifests' rules: what reads it stops,
 * saying why, until the choice is resolved. */
export const mustBeValid = (e: Encoding, what: string): Encoding => {
  const text = invalidText(e, what);
  if (text !== null) throw new Error(text);
  return e;
};

/** What is made of a key, once: as many as are kept, then all over again. */
const kept = <T>(most: number) => {
  const made = new Map<string, T>();
  return (key: string, make: () => T): T => {
    if (!made.has(key)) {
      if (made.size >= most) made.clear();
      made.set(key, make());
    }
    return made.get(key)!;
  };
};
const plans = kept<Conversion>(2000);
const problems = kept<string | null>(2000);
const hopName = (hop: HopId) => hopOf(hop).name.standard;
const keyOf = (hop: HopId, from: Encoding, to: Encoding, choice: HopChoice) => `${hop}|${encodingKey(from)}|${encodingKey(to)}|${JSON.stringify(choice)}`;
/** Why a conversion between two valid encodings can't be made, in a sentence: an operator chosen
 * breaks its rules there; null where it can. */
export const conversionProblem = (hop: HopId, from: Encoding, to: Encoding, choice: HopChoice): string | null =>
  problems(keyOf(hop, from, to, choice), () => {
    const { valid, issues } = checkHop(hop, from, to, choice);
    if (valid) return null;
    const reasons = issues
      .filter(({ level }) => level === "invalid")
      .map(({ operator, reason, side }) => `${OPERATORS.get(operator)?.name.standard ?? operator}: ${say(reason, "standard", side === "to" ? to : from)}`);
    return `${capital(hopName(hop))} from ${encodingName(from)} to ${encodingName(to)} can't be made: ${[...new Set(reasons)].join("; ")}`;
  });
/** A conversion, made once per pair of encodings and operators. `quantise`: whether the encoding
 * converted to rounds to its digital encoding method's values (not where only the numbers change).
 * Throws where either encoding isn't valid, or an operator chosen breaks the conversion's rules: a
 * conversion converts only once that is resolved. */
export const conversionOf = (hop: HopId, from: Encoding, to: Encoding, choice: HopChoice, quantise = true): Conversion =>
  plans(`${keyOf(hop, from, to, choice)}|${quantise}`, () => {
    mustBeValid(from, `The ${hopName(hop)}'s source`);
    mustBeValid(to, `The ${hopName(hop)}'s target`);
    const problem = conversionProblem(hop, from, to, choice);
    if (problem !== null) throw new Error(problem);
    return planHop(hop, intern(from), intern(to), choice, { quantise });
  });

// ─────────────────────────────────────────────────────────────── colours

/** A colour as the formulas hold it: its encoding and its numbers. */
export type Colour = { readonly encoding: Encoding; readonly coords: Numbers };

const COLOURS = new WeakSet<object>();
export const makeColour = (encoding: Encoding, coords: Numbers): Colour => {
  const colour = Object.freeze({ encoding: intern(encoding), coords: Object.freeze([...coords]) });
  COLOURS.add(colour);
  return colour;
};
export const isColour = (value: unknown): value is Colour => typeof value === "object" && value !== null && COLOURS.has(value);

/** A colour in another encoding, the same look (sameLook: exact, its numbers in the other encoding's
 * terms). */
export const convert = (colour: Colour, to: Encoding): Colour =>
  sameEncoding(colour.encoding, to) ? colour : makeColour(to, sameLook(colour.encoding, to).go(colour.coords));

// ─────────────────────────────────────────────────────────────── seeds

/** A seed: numbers in a colour image encoding, every field of it given. Plain data: kept in tare as it
 * is. */
export type Seed = { encoding: Encoding; coords: Numbers };

/** A formula's seeds: colours by name sharing one colour image encoding (an image's colours, named):
 * the encoding, once, and each seed's numbers in it. */
export type Seeds = { encoding: Encoding; coords: Record<string, Numbers> };

const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Numbers as a seed has them: a hue from 0 to below 360, no 0 below 0. */
const normalise = (e: Encoding, coords: Numbers): Numbers => {
  const hue = hueIndexOf(e);
  return coords.map((v, i) => (Object.is(v, -0) ? 0 : i === hue ? turn(v) : v));
};
/** The same of numbers a conversion gave: a grey's hue and chroma none (greyOf). */
const settled = (e: Encoding, coords: Numbers): Numbers => normalise(e, greyOf(e, coords) ?? coords);
export const NEUTRAL_GREY: Described = {
  id: "neutral-grey",
  name: { standard: "Neutral grey" },
  definition:
    "Neutral grey in an encoding, a seed left unset there: an 18% grey card lit as the encoding's adopted white, at that white's chromaticity. In scene light, 0.18 of diffuse white. On a display whose transfer function's standard renders scene light (PQ, HLG, BT.1886), the card as that renders it, diffuse white at the adopted white: 38% PQ or HLG, BT.709's OETF of 0.18 on SDR. On any other picture, 18% of the way from its medium's black to diffuse white: where camera sensitivity puts it in sRGB, 0.461 of full scale.",
  cite: [
    { source: "bt2408", at: "table 1: the grey card at 38% PQ and HLG; 7.13: scene light, the card at 0.18" },
    { source: "bt2100", at: "table 4: the reference PQ OOTF" },
    { source: "bt2390", at: "5.3.1, eq. (1): SDR's OOTF" },
    { source: "cipaDc004", at: "5.2 and its explanation 2.2: 18% grey at 0.461 of sRGB's full scale, as ISO 12232's" },
  ],
};
/** What of this module the Science section lists (described.ts). */
export const METHODS = [NEUTRAL_GREY];

/** An 18 % grey card: the light it reflects, of a perfect white diffuser's. */
const GREY_CARD = 0.18;
/**
 * Neutral grey in an encoding (NEUTRAL_GREY), through the encoding's own encode. Its luminance: a
 * picture's, where its transfer function's standard renders scene light, the card as that renders it
 * (BT.2408's 26 cd/m² on PQ at 203); else 0.18 of the way from the light of its 0 (none in a scene) to
 * diffuse white.
 */
export const greyIn = (e: Encoding): Numbers => {
  const figures = figuresOf(e);
  const { picture, black, adoptedLuminance, seenAt } = figures;
  const luminance = (picture ? rendered(figures, GREY_CARD, adoptedLuminance) : null) ?? black + GREY_CARD * (adoptedLuminance - black);
  return settled(e, encode(e, xyToXYZ(seenAt, luminance)));
};

/** A seed of an encoding and numbers. */
export const seedIn = (encoding: Encoding, coords: Numbers): Seed => ({ encoding: intern(encoding), coords: normalise(encoding, coords) });
/** A seed of a model on a named space; null where either is unknown. */
const seedOn = (model: string, space: string, coords: Numbers): Seed | null => {
  const e = encodingOn(model.toLowerCase(), space);
  return e === null ? null : seedIn(e, coords);
};

/** A number as the page shows and keeps one: six significant digits, so what is kept is what is shown. */
export const shownNumber = (v: number) => +v.toPrecision(6);
const numberText = (v: number) => String(shownNumber(v));
/** Numbers as a seed's text gives them ("0 100 50"). */
export const numbersText = (coords: Numbers): string => coords.map(numberText).join(" ");
const NUMBER_TEXT = String.raw`[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?`;
const NUMBERS_TEXT = String.raw`${NUMBER_TEXT}(?:[\s,]+${NUMBER_TEXT})*`;
const SEED_TEXT = new RegExp(String.raw`^\s*([a-z][a-z0-9-]*)(?:\s+([a-z][a-z0-9-]*))?\s+(${NUMBERS_TEXT})\s*$`, "i");
/** Numbers as text gives them, apart by blanks or commas; null where they are none. */
export const numbersFrom = (text: string): Numbers | null => {
  const numbers = text
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  return text.trim() !== "" && numbers.every(Number.isFinite) ? numbers : null;
};

/** Color.js's spaces CSS names, as the library's encodings of them: CSS Color 4's on the sRGB display
 * its colours share, CSS Color HDR's BT.2100 ones. */
const CSS_SPACES: Record<string, () => Encoding> = {
  srgb: () => encodingOn("rgb")!,
  hsl: () => encodingOn("hsl")!,
  hwb: () => encodingOn("hwb")!,
  "srgb-linear": () => spaceEncoding("css-srgb-linear")!,
  p3: () => spaceEncoding("display-p3")!,
  "p3-linear": () => spaceEncoding("css-display-p3-linear")!,
  a98rgb: () => spaceEncoding("adobe-rgb")!,
  prophoto: () => spaceEncoding("romm-rgb")!,
  rec2020: () => spaceEncoding("bt2020")!,
  "xyz-d65": () => spaceEncoding("css-xyz-d65")!,
  "xyz-d50": () => spaceEncoding("css-xyz-d50")!,
  // Color.js's ids for CSS's rec2100-pq and rec2100-hlg.
  rec2100pq: () => spaceEncoding("bt2100-pq")!,
  rec2100hlg: () => spaceEncoding("bt2100-hlg")!,
  "rec2100-linear": () => spaceEncoding("css-rec2100-linear")!,
  oklab: () => spaceEncoding("css-oklab")!,
  oklch: () => spaceEncoding("css-oklch")!,
  lab: () => spaceEncoding("css-lab")!,
  lch: () => spaceEncoding("css-lch")!,
};

/**
 * A colour's text as a seed: the seed notation (a model, a space's name, as many numbers as the model has),
 * or a colour's CSS as Color.js reads it (hex, hsl(), oklch(), color(display-p3 …),
 * color(rec2100-pq …), …), kept in the encoding CSS means where the app has it, else as OKLCh on
 * sRGB. A notation naming no space goes `onto` the encoding given (its numbers taken as they are
 * on it, with the model named), as does one naming "custom" (for an encoding of no name). Null where it
 * is no colour.
 */
export const seedFromText = (text: string, onto?: Encoding): Seed | null => {
  const own = SEED_TEXT.exec(text);
  if (own !== null) {
    const [model, space] = [own[1].toLowerCase(), own[2]?.toLowerCase()];
    const coords = numbersFrom(own[3])!;
    if (COLOUR_MODELS.get(model)?.channels.length !== coords.length) return null;
    // "custom": an encoding of no name, the one it is on (the picker's).
    if (space === "custom") return onto === undefined ? null : seedIn(withModel(onto, model), coords);
    if (space !== undefined) return seedOn(model, space, coords);
    return seedIn(onto === undefined ? encodingOn(model)! : withModel(onto, model), coords);
  }
  return cssSeed(text);
};

const cssSeed = (text: string): Seed | null => {
  let parsed;
  try {
    parsed = C.getColor(text.trim());
  } catch {
    return null;
  }
  // A component CSS has missing ("none") is 0.
  const numbers = (of: { coords: (number | null)[] }): Numbers => of.coords.map((v) => (v === null || Number.isNaN(v) ? 0 : v));
  const coords = numbers(parsed);
  const known = CSS_SPACES[parsed.space?.id as string];
  if (known !== undefined) return seedIn(known(), coords);
  // Anything else Color.js reads (rec2020-linear, …): its light as CSS's xyz-d65, as OKLCh, the same
  // look on the same display.
  return reencode(seedIn(CSS_SPACES["xyz-d65"](), numbers(C.to(parsed, C.XYZ_D65))), CSS_SPACES.oklch());
};

/** A seed as a setting keeps it: its numbers; null where they are none. */
export const seedValueOf = (value: unknown): Numbers | null => (Array.isArray(value) && value.length > 0 && value.every(isNumber) ? [...value] : null);

/** The same look in another encoding: Bradford between the adopted whites, the colorimetry kept, the
 * luminance relative to the whites and blacks, nothing mapped (exact, so it converts there and back). */
export const SAME_LOOK: HopChoice = { chromaticAdaptation: "bradford", appearance: "colorimetric", toneMapping: "relative", gamutMapping: "keep" };
/** Colours of one encoding as the same look in another: the conversions' engine, with SAME_LOOK's
 * operators. A seed the picker moves, a hue read in another model. */
export const sameLook = (from: Encoding, to: Encoding): Conversion => conversionOf("exact", from, to, SAME_LOOK, false);
export const reencode = (seed: Seed, to: Encoding): Seed =>
  sameEncoding(seed.encoding, to) ? seed : { encoding: intern(to), coords: settled(to, sameLook(seed.encoding, to).go(seed.coords)) };

// ─── a seed's channels, as the picker slides them

/** A channel as the picker slides it: its name, the range its slider covers, and to how many decimals.
 * Numbers past the range are taken too (typed): a slider covers what is usual. */
export type Channel = { name: string; min: number; max: number; decimals: number };

/** The fewest decimals that divide a range into 2000 steps or more. */
const decimalsOf = (min: number, max: number) => Math.max(0, Math.ceil(Math.log10(2000 / (max - min))));

/** An encoding's channels, as the picker slides them: over the range its colour model gives them, or,
 * for the signal itself (RGB), its transfer function. */
export const channelsFor = (e: Encoding): Channel[] =>
  channelsOf(e).map(({ name, range }) => {
    const [min, max] = range ?? [0, TRANSFER_FUNCTIONS.get(e.transferFunction)?.top ?? 1];
    return { name, min, max, decimals: decimalsOf(min, max) };
  });
