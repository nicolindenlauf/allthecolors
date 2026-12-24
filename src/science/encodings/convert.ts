/**
 * A colour image encoding's numbers as light and back: decode gives the light as the encoding means it,
 * absolute XYZ (cd/m²) on the white its observer is adapted to, and encode is its inverse. Everything
 * between two encodings (chromatic adaptation, tone and gamut mapping) is a conversion's job (hop.ts).
 * And storing those numbers, as the encoding's digital encoding method holds them.
 */
import type { ChannelDef, ColourModel } from "../../blocks/define.ts";
import { COLOUR_MODELS, DIGITAL_ENCODINGS } from "../../blocks/registry.ts";
import type { Link, Numbers } from "../chain/chain.ts";
import { NO_NAMES, numberOf, type Names, type Run } from "../chain/formula.ts";
import { seenIn } from "../chain/space.ts";
import type { Vec3 } from "../linear.ts";
import { resolved } from "./fields.ts";
import { figuresOf } from "./figures.ts";
import type { Encoding } from "./types.ts";

// ─────────────────────────────────────────────────────────────── colour models

export const channelsOf = (e: Encoding): readonly ChannelDef[] => COLOUR_MODELS.of(e.colourModel).channels;

/** An angle in degrees, from 0 to below 360. */
export const turn = (degrees: number): number => ((degrees % 360) + 360) % 360;
/** The place of a hue among an encoding's numbers; −1 where its colour model has none. */
export const hueIndexOf = (e: Encoding): number => channelsOf(e).findIndex(({ angle }) => angle);

const greys = new WeakMap<ColourModel, { where: Run; grey: readonly Run[] }>();
/** The grey a colour is where its hue is powerless, as its colour model says (ColourModel.powerless):
 * hue and chroma none; null where its hue tells something. */
export const greyOf = (e: Encoding, coords: Numbers): Numbers | null => {
  const model = COLOUR_MODELS.of(e.colourModel);
  if (model.powerless === undefined) return null;
  let made = greys.get(model);
  if (made === undefined) {
    const named = Object.fromEntries(model.channels.map(({ id }, i) => [id, { run: (_: number, v: Numbers) => v[i] }]));
    const names: Names = { ...NO_NAMES, values: { ...NO_NAMES.values, ...named } };
    greys.set(model, (made = { where: numberOf(model.powerless.where, names).run, grey: model.powerless.grey.map((n) => numberOf(n, names).run) }));
  }
  return made.where(NaN, coords) === 0 ? null : made.grey.map((run) => run(NaN, coords));
};

// ─────────────────────────────────────────────────────────────── light and numbers

const links = new WeakMap<Encoding, Link>();
/** From light (absolute XYZ, cd/m²) to an encoding's numbers, not yet stored, and back; made once per
 * encoding. */
const linkIn = (e: Encoding): Link => {
  let link = links.get(e);
  if (link === undefined) links.set(e, (link = seenIn(figuresOf(e)).link));
  return link;
};
export const encode = (e: Encoding, light: Numbers): Numbers => linkIn(e).go(light);
export const decode = (e: Encoding, coords: Numbers): Vec3 => linkIn(e).back(coords) as Vec3;

// ─────────────────────────────────────────────────────────────── storing

const FLOATS = { 16: { round: Math.f16round, max: 65504 }, 32: { round: Math.fround, max: 3.4028234663852886e38 } };
const held = (v: number, lowest: number, highest: number) => Math.min(Math.max(v, lowest), highest);

/**
 * An encoding's numbers as its digital encoding method stores them: the nearest it holds, within its
 * range. Integer codes over a range (BT.2100's full or narrow one, a method's own scaling; a channel
 * with codes of its own its span over the full range, as the ICC codes CIELAB), or floats. As they are
 * where it is continuous, or where the model's numbers are no code values and none applies.
 */
export const store = (e: Encoding, coords: Numbers): Numbers => {
  const method = DIGITAL_ENCODINGS.of(resolved(e, "digitalEncodingMethod"));
  if (method.stores === "continuous") return coords;
  if (method.stores === "float") {
    const { round, max } = FLOATS[method.bits];
    return coords.map((v) => round(held(v, -max, max)));
  }
  const top = 2 ** method.bits - 1;
  const step = 2 ** (method.bits - 8);
  const { range } = method;
  const [lowest, highest] = range === "narrow" ? [step, top - step] : [0, top];
  const channels = channelsOf(e);
  return coords.map((v, i) => {
    // Narrow range: (219·E′ + 16)·2^(n−8); around 0 (Ct and Cp, Cb and Cr) (224·C + 128)·2^(n−8). Codes
    // of its own, lowest to highest: (2^n − 1)·(v − lowest)/(highest − lowest), divided last so that
    // their own steps land on codes (ICC.1 tables 12–13: CIELAB's a* 0 at 80h, 8080h).
    const { signed, codes } = channels[i];
    const over = codes === undefined ? 1 : codes[1] - codes[0];
    const [k, zero] =
      codes !== undefined
        ? [top, -codes[0] * top]
        : typeof range === "object"
          ? [range.scale, range.zero]
          : range === "narrow"
            ? signed
              ? [224 * step, 128 * step]
              : [219 * step, 16 * step]
            : [top, signed ? (top + 1) / 2 : 0];
    return (held(Math.round((k * v + zero) / over), lowest, highest) * over - zero) / k;
  });
};
