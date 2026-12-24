/**
 * Between light and a colour's numbers: from CIE XYZ in cd/m², on the white its observer is adapted to,
 * by what a colour space says of itself (its white and primaries, the light its 0 and 1 are, its
 * transfer function) into its colour model's chain, and back. A colour image encoding is one
 * (encodings/convert.ts), and so is each space an operator works in (encodings/hop.ts).
 */
import type { ColourModel, PrimariesXy, TransferFunction } from "../../blocks/define.ts";
import { COLOUR_MODELS, OPERATORS, PRIMARIES, TRANSFER_FUNCTIONS, WHITES } from "../../blocks/registry.ts";
import { adaptation, invert, mulMat, mulVec, onWhite, rgbToXyz, xyToXYZ, type Mat3, type Vec3, type Xy } from "../linear.ts";
import { chainOf, linked, namesWithin, undone, type Context, type Element, type Link, type Numbers } from "./chain.ts";
import { curveOf, withLet } from "./curve.ts";
import { known, NO_NAMES, numberOf, type Names, type Num } from "./formula.ts";

/** A colour space, everything it says of itself looked up. */
export type Frame = {
  model: ColourModel;
  /** Null where its model has a non-linearity of its own. */
  transfer: TransferFunction | null;
  primaries: PrimariesXy | null;
  /** Its colour space white; the white its light is on; and the cone-like space light is adapted from
   * that to it in (null: it isn't, the numbers are of the light as it is). */
  white: Xy;
  seenAt: Xy;
  cones: Mat3 | null;
  /** The light its relative 0 and 1 are, in cd/m², both of its white's chromaticity, unless its black
   * has one of its own (`blackAt`, as its light is seen). */
  black: number;
  one: number;
  blackAt?: Xy;
  /** What light is multiplied by before it is read. */
  times?: number;
  /** Whether its light is a display's: a curve on a scene's is reached by undoing the rendering between. */
  picture: boolean;
  /** Its numbers, by the names formulas call them. */
  values: Readonly<Record<string, number>>;
};

const valuesIn = (values: Readonly<Record<string, number>>): Names["values"] => Object.fromEntries(Object.entries(values).map(([name, v]) => [name, known(v)]));
/** Numbers as formulas name them. */
export const nameThem = (values: Readonly<Record<string, number>>): Names => ({ ...NO_NAMES, values: { ...NO_NAMES.values, ...valuesIn(values) } });

// ─────────────────────────────────────────────────────────────── transfer functions

/** A transfer function in a space of these numbers: light to signal, and its standard's rendering of a
 * scene's light for a display (null where it has none). */
const transferIn = (transfer: TransferFunction, values: Frame["values"]): { signal: Link; rendering: Link | null } => {
  const names = withLet(nameThem(values), transfer.let);
  const { go, back } = curveOf(transfer.curve, names);
  const [on, off] = transfer.gives === "signal" ? [go, back] : [back, go];
  const signal: Link = { go: (v) => v.map((x) => on(x, v)), back: (v) => v.map((y) => off(y, v)) };
  return { signal, rendering: transfer.ootf === undefined ? null : chainOf(transfer.ootf, { names, transferFunction: signal }).link };
};

/** The luminance (cd/m²) a display of a white and a black shows a neutral signal at. */
export const neutralLight = (transfer: TransferFunction, signal: number, white: number, black: number): number => {
  const { signal: curve, rendering } = transferIn(transfer, { mediumWhiteLuminance: white, mediumBlackLuminance: black });
  const light = curve.back([signal, signal, signal]);
  if (transfer.scene) return rendering!.go(light)[0];
  return transfer.light === "cd/m²" ? light[0] : black + (white - black) * light[0];
};

/** The luminance (cd/m²) at which a space's display shows a neutral part of a scene, `share` of the light
 * of a perfect white diffuser, that itself shown at `white`: as its transfer function's standard renders
 * scenes; null where it doesn't say. */
export const rendered = ({ transfer, values }: Frame, share: number, white: number): number | null => {
  const rendering = transfer === null ? null : transferIn(transfer, values).rendering;
  if (rendering === null) return null;
  return rendering.go(rendering.back([white, white, white]).map((light) => light * share))[0];
};

// ─────────────────────────────────────────────────────────────── the edge of a gamut

/** How far RGB's cube reaches from a white w in CIE 1976 u′v′ (its own or another), at a luminance Y (1 the
 * cube's white) in a direction (degrees): to where the last channel leaves 0 to 1; nowhere if it isn't met
 * that way. XYZ of (Y, u′, v′) is Y / (4v′) · (9u′, 4v′, 12 − 3u′ − 20v′): linear in the distance, over a
 * denominator linear in it, so each bound is where a line crosses 0. */
const edgeOf = (fromXyz: Mat3, white: Vec3) => {
  const [X, Y, Z] = white;
  const d = X + 15 * Y + 3 * Z;
  const [wu, wv] = [(4 * X) / d, (9 * Y) / d];
  const a = mulVec(fromXyz, [9 * wu, 4 * wv, 12 - 3 * wu - 20 * wv]);
  return (luminance: number, degrees: number): number => {
    const [du, dv] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
    const b = mulVec(fromXyz, [9 * du, 4 * dv, -3 * du - 20 * dv]);
    let [enters, leaves] = [0, Infinity];
    /** Only where at + distance · by isn't below 0. */
    const within = (at: number, by: number) => {
      if (by < 0) leaves = Math.min(leaves, -at / by);
      else if (by > 0) enters = Math.max(enters, -at / by);
      else if (at < 0) leaves = -Infinity;
    };
    within(wv, dv);
    for (let i = 0; i < 3; i++) {
      within(a[i], b[i]);
      within(4 * wv - luminance * a[i], 4 * dv - luminance * b[i]);
    }
    return leaves < enters ? 0 : leaves;
  };
};

// ─────────────────────────────────────────────────────────────── light to numbers

/** Whether a chain goes through the encoding's transfer function. */
export const takesSignal = (chain: readonly Element[]): boolean =>
  chain.some((element) => {
    if (typeof element === "string") return element === "transferFunction";
    if ("undo" in element) return takesSignal(element.undo);
    return "through" in element && (takesSignal(element.through) || takesSignal(element.do));
  });

/** Every name the formulas of a colour model, and of the transfer function its chain goes through, read. */
export const namedBy = (model: ColourModel, transfer: TransferFunction | null): readonly string[] => [
  ...namesWithin(model.chain, model.let),
  ...(transfer === null || !takesSignal(model.chain) ? [] : namesWithin([{ curve: transfer.curve }, ...(transfer.ootf ?? [])], transfer.let)),
];
/** All that light's numbers in a space depend on: two alike in it are the same space. */
export const readOf = ({ model, transfer, values, ...rest }: Frame): string =>
  JSON.stringify([
    model.id,
    takesSignal(model.chain) ? transfer?.id : null,
    rest,
    namedBy(model, transfer)
      .filter((name) => name in values)
      .map((name) => values[name]),
  ]);

/** A space ready to use: light (XYZ, cd/m², on the white it is seen at) to its numbers and back; and what
 * a chain going on from there reads. `corners`: light of the corners of the gamut a conversion comes
 * from, 0 and 1 this space's. */
export const seenIn = (frame: Frame, corners?: readonly Vec3[]): { link: Link; context: Context } => {
  const { model, transfer, primaries, white, seenAt, cones, black, blackAt, one, times = 1, picture, values } = frame;
  const at = xyToXYZ(white);
  const adapt = cones === null ? null : adaptation(cones, seenAt, white);
  const toXyz = primaries === null ? null : rgbToXyz(onWhite(primaries, white));
  const onRgb = model.of === "rgb";
  if (onRgb && toXyz === null) throw new Error(`${model.name.standard} needs primaries`);

  const curve = transfer !== null && takesSignal(model.chain) ? transferIn(transfer, values) : null;
  const ofScene = curve !== null && transfer!.scene === true && picture;
  const absolute = model.absolute === true || (curve !== null && transfer!.light === "cd/m²");
  // Light to what the chain starts from: XYZ on its white, or RGB; relative, unless it takes cd/m².
  const [span, floor] = absolute || ofScene ? [1, 0] : [one - black, black];
  const fromXyz = toXyz === null ? null : invert(toXyz);
  const linear = onRgb ? (adapt === null ? fromXyz! : mulMat(fromXyz!, adapt)) : adapt;
  const neutral: Vec3 = onRgb ? [1, 1, 1] : at;
  const dark = blackAt === undefined ? neutral : linear === null ? xyToXYZ(blackAt) : mulVec(linear, xyToXYZ(blackAt));
  const start: Element = {
    matrix: linear ?? [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    over: span / times,
    plus: dark.map((c) => (-c * floor) / span),
  };

  const signal = curve?.signal;
  const top = signal?.back([1])[0];
  const functions: Record<string, (...args: number[]) => number> = {};
  if (toXyz !== null) functions.edge = edgeOf(fromXyz!, at);
  if (corners !== undefined) {
    const own = corners.map((light) => (adapt === null ? light : mulVec(adapt, light)).map((c, i) => (c - black * at[i]) / (one - black)));
    functions.sourceEdge = edgeOf(invert([0, 1, 2].map((row) => own.map((corner) => corner[row]))) as unknown as Mat3, at);
  }
  const names = nameThem({ ...values, ...(toXyz === null ? {} : { kr: toXyz[1][0], kg: toXyz[1][1], kb: toXyz[1][2] }) });
  const all: Names = {
    ...names,
    // The signal of a share of the light its 1 stands for.
    curves: signal === undefined ? {} : { signal: { go: (x) => signal.go([x * top!])[0], back: (y) => signal.back([y])[0] / top! } },
    functions,
  };
  const lit = chainOf([start], { names: all }).link;
  const before = ofScene ? [lit, undone(curve!.rendering!)] : [lit];
  const chain = chainOf(model.chain, {
    names: withLet(all, model.let),
    transferFunction: signal,
    white: neutral.map((c) => c * (absolute ? one : 1)),
    corners: corners?.map((light) => before.reduce<Numbers>((v, link) => link.go(v), light)),
  });
  return { link: linked([...before, chain.link]), context: { ...chain.context, names: all, transferFunction: undefined } };
};

// ─────────────────────────────────────────────────────────────── an operator's spaces

/** A space an operator works in, by its building blocks: what it leaves unsaid is where the light is. */
export type Space = {
  colourModel: string;
  /** On the medium converted into: its gamut's primaries and its white, 0 its black and 1 its white. */
  onMedium?: true;
  primaries?: string;
  /** Unless given, the white the light is on. */
  colourSpaceWhitePoint?: string;
  /** How light is adapted to its white; unless given it isn't. */
  colourSpaceAdaptation?: string;
  /** Linear unless given. */
  transferFunction?: string;
  /** The light (cd/m²) its relative 0 and 1 are: cd/m² themselves unless given. */
  black?: Num;
  white?: Num;
  /** What light is multiplied by before it is read there: nothing unless given. */
  times?: Num;
};

/** Where the light is, for an operator's space: one side of a conversion. `neutral`: the chromaticity its
 * own greys have there, its black's; the white it is seen at, unless light wasn't adapted to that. */
export type Side = Pick<Frame, "seenAt" | "values" | "black"> & {
  neutral: Xy;
  gamut: PrimariesXy | null;
  medium: { white: number; whitePoint: Xy };
};

export const frameIn = (space: Space, side: Side, names: Names): Frame => {
  const number = (n: Num) => numberOf(n, names).run(NaN, []);
  const { onMedium = false } = space;
  return {
    model: COLOUR_MODELS.of(space.colourModel),
    transfer: TRANSFER_FUNCTIONS.of(space.transferFunction ?? "linear"),
    primaries: space.primaries === undefined ? (onMedium ? side.gamut : null) : PRIMARIES.of(space.primaries),
    white: space.colourSpaceWhitePoint === undefined ? (onMedium ? side.medium.whitePoint : side.seenAt) : WHITES.of(space.colourSpaceWhitePoint).xy,
    seenAt: side.seenAt,
    cones: space.colourSpaceAdaptation === undefined ? null : (OPERATORS.of(space.colourSpaceAdaptation).cones ?? null),
    black: space.black === undefined ? (onMedium ? side.black : 0) : number(space.black),
    blackAt: onMedium ? undefined : side.neutral,
    one: space.white === undefined ? (onMedium ? side.medium.white : 1) : number(space.white),
    times: number(space.times ?? 1),
    picture: true,
    values: side.values,
  };
};
