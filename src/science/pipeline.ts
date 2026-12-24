/**
 * The pipeline's stages: the seeds, in their colour image encoding; the input conversion into the
 * working encoding; the formula's palette, worked out there; the output conversion into the output
 * encoding; and the display conversion into your display's. A stage is an image: its encoding, once, and
 * each colour's numbers in it, as that encoding stores them (its digital encoding method's values: the
 * bit depth); their light is what the encoding decodes them to. A palette's colours are an image's
 * pixels, and so are the seeds. A stage says how far storing moved each colour, and, where a conversion
 * made it, keeps its record: each step, once, and how far it moved each colour, which the stage's step
 * rows show (stepView). The next stage starts from the colours as they are, as a node of a colour
 * pipeline takes the image the one before it gives. The conversions are encodings/hop.ts's, with the
 * operators the pipeline chooses; drawing a colour is the page's (ui/display.tsx), through drawerOf.
 */
import type { Compiled, Declaration, ParamValue } from "../formulas/index.ts";
import type { ViewOutput } from "../formulas/native/define.ts";
import type { Numbers } from "./chain/chain.ts";
import { conversionOf, conversionProblem, encodingName, greyIn, intern, invalidReasons, invalidText, makeColour, numbersText } from "./colour.ts";
import { deltaEitp, itpIn } from "./delta-e.ts";
import type { Described } from "./described.ts";
import {
  channelsOf,
  choose,
  chooseEach,
  decode,
  encode,
  failing,
  figuresOf,
  fromPreset,
  resolved,
  say,
  STEP_IDS,
  store,
  type Condition,
  type Conversion,
  type Encoding,
  type HopChoice,
  type HopId,
  type StepId,
  type StepRun,
  type Trace,
} from "./encodings/index.ts";
import type { Vec3 } from "./linear.ts";

// ─────────────────────────────────────────────────────────────── what a stage holds

/** Colours in one encoding: the encoding, once, and each colour's numbers in it (an image, its
 * colours its pixels). Plain data, as the workers hand it on. */
export type Image = { encoding: Encoding; coords: Numbers[] };
/** What a conversion did to an image: the encoding it converted from, each step as it ran, and what each
 * step did to each colour. */
export type ImageRecord = { from: Encoding; steps: Record<StepId, StepRun>; colours: Record<StepId, Trace>[] };
/** A stage: its label, its image, how far its encoding, storing it, moved each colour (its bit depth, its
 * range; ΔE ITP), and where a conversion made it, that conversion's record; `notes`: what a palette's
 * formula has to say of it. */
export type Stage = Image & { label: string; stored: number[]; record?: ImageRecord; notes?: string[] };

/** Each colour's light: absolute XYZ (cd/m²), as the image's encoding means it. */
export const lightsOf = ({ encoding, coords }: Image): Vec3[] => coords.map((c) => decode(encoding, c));

/** Numbers entered or worked out, as a stage: as its encoding stores them. Throws where some stand for more
 * light than there are numbers for (a logarithmic signal of 100); `called`: what each colour is. */
const imageOf = (label: string, encoding: Encoding, given: readonly Numbers[], called: (i: number) => string): Stage => {
  const itp = itpIn(encoding);
  const coords = given.map((c) => store(encoding, c));
  const stored = given.map((c, i) => {
    const light = decode(encoding, c);
    if (!light.every(Number.isFinite)) throw new Error(`${called(i)} (${numbersText(c)}) stands for more light than can be calculated with`);
    return deltaEitp(itp(light), itp(decode(encoding, coords[i])));
  });
  return { label, encoding, coords, stored };
};
/** An image through a conversion: the image it gives, and its record. */
const converted = (label: string, image: Image, conversion: Conversion): Stage => {
  const out = image.coords.map((c) => conversion.run(c));
  return {
    label,
    encoding: conversion.to,
    coords: out.map((o) => o.coords),
    stored: out.map((o) => o.record.stored),
    record: { from: image.encoding, steps: conversion.steps, colours: out.map((o) => o.record.steps) },
  };
};

// ─────────────────────────────────────────────────────────────── how far colours moved

/** Whether a colour's move (ΔE ITP) is marked: from 1 up, a just noticeable difference (BT.2124, annex 1). */
export const isNoticeable = (moved: number) => moved >= 1;
/** What moves colours on their way into a stage: a step of a conversion, or storing them. */
export type Mover = StepId | "stored";
/** How far each mover moved each colour of a stage, in their order: those that moved any noticeably. */
export const movesOf = ({ stored, record }: Stage): { mover: Mover; each: number[] }[] =>
  [
    ...(record === undefined ? [] : STEP_IDS.map((step) => ({ mover: step, each: record.colours.map((steps) => steps[step].moved) }))),
    { mover: "stored" as const, each: stored },
  ].filter(({ each }) => each.some(isNoticeable));

// ─────────────────────────────────────────────────────────────── settings

/** Your display: its encoding, and the operators of the display conversion into it. */
export type Display = { encoding: Encoding; choice: HopChoice };

// ─────────────────────────────────────────────────────────────── what stops a stage

/** What the stages read before any colour: the seeds' encoding, the working encoding, the input
 * conversion's operators, the generator's rules, the output encoding, the output conversion's
 * operators, your display's encoding and the display conversion's operators. */
export type Input = "seedsIn" | "working" | "input" | "rules" | "output" | "outputChoice" | "display" | "displayChoice";

/** A rule a generator states of the working encoding it works in: the manifests' kind, its sources
 * the generator's. */
export type GeneratorRule = Condition & { reason: string };
/** A formula's seeds by name: each its numbers; null, or none given, left unset. */
export type SeedValues = Readonly<Record<string, Numbers | null>>;

/**
 * Why a stage can't run, known before any colour: an encoding it reads breaks the manifests' rules, a
 * seed isn't as many numbers as its encoding takes, a conversion can't be made between its two (an
 * operator chosen breaks its rules there), or the working encoding breaks a generator's. The stage stops
 * at it, saying why, until it is resolved. `about`: what is to change, where it is said; `involves`:
 * everything it reads (another value of any might lift it); `rules`: a generator's broken ones.
 */
export type Halt<R extends GeneratorRule = GeneratorRule> = { text: string; about: Input; involves: readonly Input[]; rules?: readonly R[] };

const invalidHalts = (e: Encoding, what: string, about: Input): Halt<never>[] => {
  const text = invalidText(e, what);
  return text === null ? [] : [{ text, about, involves: [about] }];
};
/** A conversion that can't be made, between two valid encodings (an invalid one is a halt of its own). */
const conversionHalts = (hop: HopId, from: Encoding, to: Encoding, choice: HopChoice, about: Input, involves: readonly Input[]): Halt<never>[] => {
  if (invalidReasons(from) !== null || invalidReasons(to) !== null) return [];
  const text = conversionProblem(hop, from, to, choice);
  return text === null ? [] : [{ text, about, involves }];
};
/** A stage stops at its halts: all of them said. */
const stopAt = (halts: readonly Halt[]) => {
  if (halts.length > 0) throw new Error(halts.map(({ text }) => text).join(" "));
};

export const seedsHalts = (encoding: Encoding, seeds: SeedValues): Halt<never>[] => {
  const invalid = invalidHalts(encoding, "The seeds' encoding", "seedsIn");
  if (invalid.length > 0) return invalid;
  const names = channelsOf(encoding).map(({ name }) => name);
  return Object.entries(seeds).flatMap(([seed, coords]) =>
    coords === null || coords.length === names.length
      ? []
      : [
          {
            text: `The seed ${seed} (${numbersText(coords)}) isn't a colour of its encoding: ${encodingName(encoding)} takes ${names.length} numbers (${names.join(", ")}).`,
            about: "seedsIn",
            involves: ["seedsIn"],
          },
        ],
  );
};
export const workingHalts = (working: Encoding): Halt<never>[] => invalidHalts(working, "The working encoding", "working");
export const intoWorkingHalts = (from: Encoding, working: Encoding, input: HopChoice): Halt<never>[] => [
  ...workingHalts(working),
  ...conversionHalts("input", from, working, input, "input", ["seedsIn", "working", "input"]),
];
/** The generator's rules merged onto the manifests': a working encoding breaking one isn't valid for
 * it, until it is changed (the pipeline's choice, or that encoding itself). */
export const paletteHalts = <R extends GeneratorRule>(rules: readonly R[], working: Encoding): Halt<R>[] => {
  const invalid = workingHalts(working);
  if (invalid.length > 0) return invalid;
  const broken = failing(working, rules);
  if (broken.length === 0) return [];
  const reasons = [...new Set(broken.map((rule) => say(rule.reason, "standard", working)))].join("; ");
  const text = `The working encoding (${encodingName(working)}) isn't one the generator works in: ${reasons}. Change the working encoding: choose another for the pipeline, or edit that one in the library.`;
  return [{ text, about: "working", involves: ["working", "rules"], rules: broken }];
};
export const outputHalts = (output: Encoding): Halt<never>[] => invalidHalts(output, "The output encoding", "output");
export const intoOutputHalts = (working: Encoding, choice: HopChoice, output: Encoding): Halt<never>[] => [
  ...workingHalts(working),
  ...outputHalts(output),
  ...conversionHalts("output", working, output, choice, "outputChoice", ["working", "outputChoice", "output"]),
];
export const displayHalts = (display: Encoding): Halt<never>[] => invalidHalts(display, "Your display's encoding", "display");
export const onDisplayHalts = (output: Encoding, display: Encoding, choice: HopChoice): Halt<never>[] => [
  ...outputHalts(output),
  ...displayHalts(display),
  ...conversionHalts("display", output, display, choice, "displayChoice", ["output", "display", "displayChoice"]),
];

/** What a view reads before any colour (`seedsIn`: the seeds' encoding as the view takes it). */
export type ViewInputs<R extends GeneratorRule> = {
  seeds: SeedValues;
  seedsIn: Encoding;
  working: Encoding;
  input: HopChoice;
  rules: readonly R[];
  output: Encoding;
  outputChoice: HopChoice;
};
/** What stops a view, its stages' halts in their order, each said once. */
export const viewHalts = <R extends GeneratorRule>({ seeds, seedsIn, working, input, rules, output, outputChoice }: ViewInputs<R>): Halt<R>[] => {
  const all: Halt<R>[] = [
    ...seedsHalts(seedsIn, seeds),
    ...intoWorkingHalts(seedsIn, working, input),
    ...paletteHalts(rules, working),
    ...intoOutputHalts(working, outputChoice, output),
  ];
  return all.filter((halt, i) => all.findIndex(({ text }) => text === halt.text) === i);
};

// ─────────────────────────────────────────────────────────────── the stages

/** The seeds as entered: their numbers in their encoding, in the order the formula declares them,
 * each left unset neutral grey there (greyIn). */
export const seedsStage = (seeds: SeedValues, encoding: Encoding, { seeds: declared }: Declaration): Stage => {
  stopAt(seedsHalts(encoding, seeds));
  return imageOf(
    `As entered: ${encodingName(encoding)}`,
    encoding,
    declared.map(({ name }) => seeds[name] ?? greyIn(encoding)),
    (i) => `The seed ${declared[i].name}`,
  );
};

/** Into the working encoding: the seeds through the input conversion. */
export const intoWorking = (seeds: Image, working: Encoding, input: HopChoice): Stage => {
  stopAt(intoWorkingHalts(seeds.encoding, working, input));
  return converted(encodingName(working, working), seeds, conversionOf("input", seeds.encoding, working, input));
};

/** The formula run on the seeds in the working encoding, there: its palette. `output`: where the view
 * sends its colours (what grid() samples and farthest() measures). */
export const runPalette = (
  compiled: Compiled,
  rules: readonly GeneratorRule[],
  seeds: Image,
  params: Record<string, ParamValue>,
  working: Encoding,
  output: ViewOutput,
): Stage => {
  stopAt(paletteHalts(rules, working));
  const notes = new Set<string>();
  const colours = compiled.run({
    seeds: seeds.coords.map((coords) => makeColour(seeds.encoding, coords)),
    params,
    working,
    output,
    note: (text) => notes.add(text),
  });
  const palette = imageOf(
    encodingName(working, working),
    working,
    colours.map(({ coords }) => coords),
    (n) => `Colour n = ${n}`,
  );
  return notes.size === 0 ? palette : { ...palette, notes: [...notes] };
};

/** The palette through the output conversion: the output encoding's values (its digital encoding's),
 * with the conversion's record. */
export const intoOutput = (palette: Image, choice: HopChoice, output: Encoding): Stage => {
  stopAt(intoOutputHalts(palette.encoding, choice, output));
  return converted(`${encodingName(output)} values`, palette, conversionOf("output", palette.encoding, output, choice));
};

// ─────────────────────────────────────────────────────────────── a step of a conversion

/** A step of the conversion making a stage, as its row shows it: the step's label, the encoding its
 * light is seen in (relative to that encoding's white), and each colour as the step left it (its light,
 * absolute XYZ, the conversions' common space; how far the step moved it). */
export type StepView = { label: string; seenIn: Encoding; traces: Trace[] };

/** A step of the conversion making a stage, read off its record: nothing converted again. Its light is in
 * the terms of the encoding converted from until tone mapping, of the one converted to from it on; seen by
 * an observer adapted to the white of the one converted from until chromatic adaptation, of the one
 * converted to from it on (ISO 22028-1's adapted white). None where no conversion made the stage. */
export const stepView = (stage: Stage, step: StepId): StepView | null => {
  if (!STEP_IDS.includes(step)) throw new Error(`No step ${step}`);
  if (stage.record === undefined) return null;
  const { from, steps, colours } = stage.record;
  const { label, terms, white } = steps[step];
  const side = { from, to: stage.encoding };
  return {
    label,
    seenIn: terms === white ? side[terms] : intern(choose(side[terms], "adaptedWhiteChromaticity", resolved(side[white], "adaptedWhiteChromaticity"))),
    traces: colours.map((traces) => traces[step]),
  };
};

// ─────────────────────────────────────────────────────────────── your display

/** The output through the display conversion into your display's encoding: the values your display
 * is sent (its colour code), with the conversion's record. Into the output's own encoding nothing
 * changes: your display is sent the output as it is. */
export const displayStage = (output: Image, display: Encoding, choice: HopChoice): Stage => {
  stopAt(onDisplayHalts(output.encoding, display, choice));
  return converted(`${encodingName(display)} values, as your display shows them`, output, conversionOf("display", output.encoding, display, choice));
};

// ─────────────────────────────────────────────────────────────── drawing on your display

/** CSS Color HDR's reference: 203 cd/m² is where the browser puts the OS's SDR white. */
export const CSS_REFERENCE_WHITE = 203;

export const TO_THE_BROWSER: Described = {
  id: "to-the-browser",
  name: { standard: "Handing light to the browser" },
  definition:
    "Every colour the page draws, as your display gives it: converted into Rec. 2100 PQ (BT.2020 primaries, D65) with its adopted white at 203 cd/m², the reference white the browser puts at your system's SDR white, and its black at no light (black point compensation: your display adds its own), and handed to an HDR canvas as its PQ signal; without one, as CSS's rec2100-linear (1 is 203 cd/m²), up to SDR white.",
  cite: [{ source: "csshdr" }, { source: "bt2408" }, { source: "st2084" }, { source: "iso18619" }],
};
/** What of this module the Science section lists (described.ts). */
export const METHODS = [TO_THE_BROWSER];

/** What the page hands the browser light in: Rec. 2100 PQ (BT.2020 primaries, D65), its adopted
 * white at CSS's reference white (the browser puts it at your OS's SDR white), up to PQ's 10 000. */
const SENT: Encoding = intern(chooseEach(fromPreset("bt2100-pq"), { adoptedWhiteLuminance: CSS_REFERENCE_WHITE, mediumWhiteLuminance: 10000 }));
/** The same light on an SDR canvas: Display P3, 1 at the SDR white (a canvas's CSS colours stop there),
 * 0 at no light (the display adds its black). */
const SENT_SDR: Encoding = intern(
  chooseEach(fromPreset("display-p3"), {
    colourSpaceWhiteLuminance: CSS_REFERENCE_WHITE,
    adoptedWhiteLuminance: CSS_REFERENCE_WHITE,
    mediumWhiteLuminance: CSS_REFERENCE_WHITE,
    mediumBlackLuminance: 0,
  }),
);
/** Your display's light, as the browser takes it: its white at the browser's (Bradford), its SDR white
 * at CSS's reference white, its black (what its code 0 means) at no light, the display adding its
 * own (ISO 18619's black point compensation), within what the browser takes. */
const HAND_OFF: HopChoice = {
  chromaticAdaptation: "bradford",
  appearance: "colorimetric",
  toneMapping: "relative",
  gamutMapping: "clip",
  params: { blackPoint: "compensated" },
};

/** The same light as CSS writes it: CSS Color HDR's rec2100-linear (1 = 203 cd/m²). */
const CSS_LINEAR: Encoding = intern(fromPreset("css-rec2100-linear"));

/** What the page sends the browser for light: the PQ signal an HDR canvas is given, the same light
 * as CSS (rec2100-linear, 1 = 203 cd/m²), and as an SDR canvas's Display P3 (1 at SDR white). */
export type Sent = { pq: Numbers; css: string; sdr: Numbers; nominal: Vec3 };

/** Your display's light (absolute XYZ, cd/m², as it gives it) as the page hands it to the browser:
 * the conversions' engine, from your display's encoding into the browser's (HAND_OFF). */
export const sending = (display: Encoding): ((shown: Vec3) => Sent) => {
  const hdr = conversionOf("display", display, SENT, HAND_OFF, false);
  const sdr = conversionOf("display", display, SENT_SDR, HAND_OFF, false);
  return (shown) => {
    const pq = hdr.goLight(shown);
    // The light that signal means, nominal: 203 cd/m² the browser's SDR white.
    const nominal = decode(SENT, pq);
    // A canvas takes one of these, a swatch another: each worked out when asked for.
    return {
      pq,
      get css() {
        return `color(rec2100-linear ${encode(CSS_LINEAR, nominal)
          .map((c) => +c.toFixed(5))
          .join(" ")})`;
      },
      get sdr() {
        return sdr.goLight(shown);
      },
      nominal,
    };
  };
};

/** Light as your display shows it: what it gives (`shown`, cd/m²), what the page sends the browser, and
 * when asked, the most any step of the display conversion, or its values, moved it on the way (ΔE ITP).
 * Made where it is drawn, never kept with a colour. */
export type Drawn = Sent & { shown: Vec3; moved: () => number };

/**
 * How light in an encoding is drawn on your display: through the display conversion (the
 * conversions' engine, with your display conversion's operators, as every conversion), then handed
 * to the browser (sending); null for more light than can be calculated with. Made once per encoding drawn
 * from; throws where that conversion can't be made (an encoding not valid, an operator its rules refuse).
 */
export const drawerOf = (from: Encoding, display: Display): ((light: Vec3) => Drawn | null) => {
  const conversion = conversionOf("display", from, display.encoding, display.choice);
  const send = sending(display.encoding);
  return (light) => {
    if (!light.every(Number.isFinite)) return null;
    const shown = decode(display.encoding, conversion.goLight(light));
    const moved = () => {
      const { steps, stored } = conversion.runLight(light).record;
      return Math.max(stored, ...STEP_IDS.map((step) => steps[step].moved));
    };
    return Object.assign(send(shown), { shown, moved });
  };
};

// ─────────────────────────────────────────────────────────────── the check

export type Deltas = {
  /** ΔE ITP per swatch, what was asked for against what the output shows. */
  each: number[];
  /** The smallest ΔE ITP between two swatches of the output, and which. */
  closest: { delta: number; pair: [number, number] } | null;
};

/** BT.2124's ΔE ITP between the working palette (asked) and what the output shows (shown), each beside its
 * own adopted white, that at the output's luminance; and the closest pair in the output: how distinct the
 * palette stays. */
export const deltas = (asked: Image, shown: Image): Deltas => {
  const [a, b] = [asked, shown].map((image) => lightsOf(image).map(itpIn(image.encoding, figuresOf(shown.encoding).adoptedLuminance)));
  let closest: Deltas["closest"] = null;
  for (let i = 0; i < b.length; i++)
    for (let j = i + 1; j < b.length; j++) {
      const delta = deltaEitp(b[i], b[j]);
      if (closest === null || delta < closest.delta) closest = { delta, pair: [i, j] };
    }
  return { each: a.map((x, i) => deltaEitp(x, b[i])), closest };
};
