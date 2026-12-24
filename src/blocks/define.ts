/**
 * What a building block is: something a library item uses without bringing it itself (a colour model,
 * a set of primaries, a transfer function, a gamut mapping, …).
 *
 * A block is one file, in its kind's folder, named by its id, its default export made by the kind's
 * `define…` below, and holds data only: what it is (its name in each terminology, its definition), the
 * sources it was made from (at least one, or it doesn't compile), what it requires, recommends and fixes
 * of the encoding it is in, and its arithmetic as its source prints it: formulas (science/chain/), one
 * direction, the other derived. The registry (registry.ts) finds it: nothing else names it, so a new
 * block is a new file and nothing more.
 *
 * Its formulas read the encoding they are in by its fields' ids (`mediumWhiteLuminance`, …), each as the
 * calculations take it, in cd/m² or lux. A colour model's and an operator's read what follows from it
 * too: `kr`, `kg` and `kb`, its primaries' share of its white's luminance; `signal(x)`, its transfer
 * function on a share of the light its signal 1 stands for; and `edge(Y, h)`, how far its RGB cube
 * reaches from its white in CIE 1976 u′v′, at a luminance (1 the white's) in a direction (degrees).
 */
import type { Curve, Pieces } from "../science/chain/curve.ts";
import type { Element } from "../science/chain/chain.ts";
import type { Num } from "../science/chain/formula.ts";
import type { Space } from "../science/chain/space.ts";
import type { Described } from "../science/described.ts";
import type { Cite, HopRule, Lock, OperatorParam, Rule, StepId, Texts } from "../science/encodings/types.ts";
import type { Mat3, Xy } from "../science/linear.ts";

/** What every block says of itself: what anything made after a source does (science/described.ts),
 * and where it goes in lists. */
export type Block = Described & {
  /** Its name where a list of names is put together ("white 100 · ACES 2.0"); its standard name unless
   * given; "" to be left out. */
  short?: string;
  /** Its place in menus, lowest first; those giving none come last, by id. */
  order?: number;
};

/** What a block an encoding's field chooses says of the rest of that encoding. */
export type OptionBlock = Block & {
  /** Invalid without these: greyed out in menus, still selectable, the encoding flagged. */
  requires?: readonly Rule[];
  /** Valid without these, but unusual: a warning. */
  recommends?: readonly Rule[];
  /** Other fields it fixes: greyed out, showing the value and why. */
  locks?: readonly Lock[];
};

/** Names for the formulas of a chain: numbers, or curves; each may use the ones before it. */
export type Let = Pieces["let"];

// ─────────────────────────────────────────────────────────────── an encoding's fields

/** A channel: its name in formulas, as shown, written out (TeX), and what is usual for it (a slider's
 * range; a number past it is taken too). `angle`: a hue, in degrees. `signed`: around 0, which a
 * digital encoding puts in the middle of its codes. `codes`: the numbers a full range of codes spans,
 * where they aren't a signal's (0 to 1): CIELAB's, as the ICC codes them. */
export type ChannelDef = { id: string; name: string; tex?: string; range?: [number, number]; angle?: true; signed?: true; codes?: [number, number] };

/** A colour model: its channels, as many as it has, and the chain giving its numbers. */
export type ColourModel = OptionBlock & {
  channels: readonly ChannelDef[];
  /** What the chain starts from: linear RGB on the encoding's primaries, or CIE XYZ. Relative: 0 its
   * black (a picture's medium's, a scene's none), 1 its colour space white (XYZ's Y); or as its transfer
   * function takes it, where that is a link of the chain. */
  of: "rgb" | "xyz";
  /** Its numbers are cd/m² of their own, whatever white the encoding has: the chain starts from them. */
  absolute?: true;
  let?: Let;
  chain: readonly Element[];
  /** Its polar form's id, where it has no hue of its own and another model gives it one. */
  polar?: string;
  /** The two channels whose angle is its hue, where it has no polar form: atan2(second, first). */
  opponent?: readonly [number, number];
  /** Where its hue is powerless, no more than a conversion's numerical noise: a condition on its
   * channels; and each number of the grey a colour then is. */
  powerless?: { where: string; grey: readonly Num[]; cite: readonly Cite[] };
  /** Whether its numbers are the code values a digital encoding method stores (BT.2100's R′G′B′ and
   * ICtCp, the ICC's CIELAB): only these are quantised; any other's, the method doesn't apply to. */
  coded?: true;
};
export const defineColourModel = (model: ColourModel): ColourModel => model;

export type PrimariesXy = { red: Xy; green: Xy; blue: Xy };
/** Three primaries, CIE 1931 xy. */
export type Primaries = OptionBlock & PrimariesXy;
export const definePrimaries = (primaries: Primaries): Primaries => primaries;

/** A white point, CIE 1931 xy. */
export type White = OptionBlock & { xy: Xy };
export const defineWhite = (white: White): White => white;

/** A transfer function: its curve between a colour's linear light and its signal, on each channel. */
export type TransferFunction = OptionBlock & {
  /** Names for its curve and its rendering. */
  let?: Let;
  /** Which way its curve goes, as its standard prints it: from light to signal, or from signal to light. */
  gives: "signal" | "light";
  curve: Curve;
  /** The light of its curve: relative (0 the encoding's black, its medium's on a picture, none in a
   * scene; 1 its colour space white), or in cd/m². */
  light: "relative" | "cd/m²";
  /** Its curve is on a scene's light, whatever the image state (HLG's): a picture's goes through `ootf`. */
  scene?: true;
  /** Its standard's rendering of a scene for display (its reference OOTF): from the scene's linear RGB, on
   * the scale its formula has it (its curve's, where that is on a scene's light), to the display's, in
   * cd/m². */
  ootf?: readonly Element[];
  /** Whether its signal is absolute: 1 the same luminance whatever the encoding says (which it locks the
   * colour space white luminance to), and 0 none. */
  absolute?: true;
  /** How far its signal usually goes (a slider's end); 1 unless given. */
  top?: number;
};
export const defineTransferFunction = (transfer: TransferFunction): TransferFunction => transfer;

/** How an encoding's values are stored: real numbers, floats, or integer codes over a range (full,
 * narrow, or a scaling of its own: how many codes 1 is, and the code of 0). */
export type DigitalEncoding = OptionBlock &
  (
    | { stores: "continuous" }
    | { stores: "float"; bits: 16 | 32 }
    | { stores: "integer"; bits: number; range: "full" | "narrow" | { scale: number; zero: number } }
  );
export const defineDigitalEncoding = (method: DigitalEncoding): DigitalEncoding => method;

export type ImageState = OptionBlock & { picture: boolean };
export const defineImageState = (state: ImageState): ImageState => state;

// ─────────────────────────────────────────────────────────────── a conversion's operators

/** What an operator does at a step: takes the light into a space (as the encoding converted from sees
 * it), its numbers through a chain there, and back to light (out of a space as the one converted to sees
 * it: the same unless given). Light as it is, absolute XYZ in cd/m², where it goes into none. `label`:
 * what it says it does, ${…} a formula in the rules' language over what the operator reads and names. */
export type Does = { in?: Space; out?: Space; do: readonly Element[]; label: string };

/** How an operator says it is called, undone. */
export type Undone = { name: Texts; short?: string; order?: number; definition: string; label: string };

/** A way of performing a step of a conversion: chromatic adaptation by a transform, tone mapping by a
 * curve, gamut mapping by an algorithm, or a rendering performing several. */
export type Operator = Block & {
  /** The steps it performs: the first its own, any others it replaces (made irrelevant). */
  performs: readonly [StepId, ...StepId[]];
  /** Invertible without loss: only these make the exact conversion (there and back). */
  exact: boolean;
  /** Itself run backwards, which the registry then offers as an operator of its own (`${id}-inverse`:
   * registry.ts). */
  inverse?: Undone;
  /** Of one the registry made by running another backwards: that one, and what it says it does then. */
  undoes?: { operator: Operator; label: string };
  requires?: readonly HopRule[];
  recommends?: readonly HopRule[];
  params?: readonly OperatorParam[];
  /** What it reads of each of the two encodings, by the names its formulas call them: formulas in the
   * rules' language, over that encoding's fields, `valuesBlack` (the light its values' 0 is) and what the
   * operator takes. */
  reads?: { from?: Readonly<Record<string, string>>; to?: Readonly<Record<string, string>> };
  let?: Let;
} & (
    | {
        /** The cone-like space chromatic adaptation scales in, as von Kries does (XYZ to cones); null: not
         * at all, the one white showing as itself. */
        cones: Mat3 | null;
        steps?: undefined;
      }
    | { cones?: undefined; steps: Partial<Record<StepId, Does>> }
  );
export const defineOperator = (operator: Operator): Operator => operator;

/** Rules on a conversion's two encodings: the one converted from, or to, a picture (so on a reference
 * medium). */
export const toPicture = (reason: string, cite: readonly Cite[]): HopRule => ({ side: "to", formula: "isPicture(imageState)", reason, cite });
export const fromPicture = (reason: string, cite: readonly Cite[]): HopRule => ({ side: "from", formula: "isPicture(imageState)", reason, cite });
/** A mapping of one gamut onto another needs the one converted from: a picture's medium's, a scene's
 * primaries. */
export const fromGamut = (name: string, cite: readonly Cite[]): HopRule => ({
  side: "from",
  formula: 'isPicture(imageState) or not equalText(primaries, "none")',
  reason: `${name} maps the gamut converted from onto the one converted to: a scene's is its {primaries}, and {colourModel=} has none`,
  cite,
});
