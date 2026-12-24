/** What colour models fix or require of the encoding they are in, and the channels and elements several
 * share (a helper, not a block: blocks have a default export). */
import type { Element } from "../../science/chain/chain.ts";
import type { Pieces } from "../../science/chain/curve.ts";
import type { Num } from "../../science/chain/formula.ts";
import type { Cite, Lock, Rule } from "../../science/encodings/types.ts";
import type { ChannelDef, ColourModel } from "../define.ts";

const ISO_RGB: Cite[] = [{ source: "iso22028_1", at: "3.3, note 2" }];

/** A model worked out from an additive RGB colour space: it needs one. */
export const onRgbSpace: Rule[] = [
  { field: "primaries", notIn: ["none"], reason: "{colourModel=} is worked out from an additive RGB colour space: it needs {primaries}", cite: ISO_RGB },
  {
    field: "transferFunction",
    notIn: ["none"],
    reason: "{colourModel=} is worked out from an additive RGB colour space: it needs a {transferFunction} (linear at least)",
    cite: ISO_RGB,
  },
];

/** HSL, HSV and HWB are worked out from picture-referred, non-linear RGB in [0, 1]: `nonLinear` who has
 * them so, `range` who gives their ranges. */
export const onEncodedPictures = (nonLinear: readonly Cite[], range: readonly Cite[]): Rule[] => [
  {
    field: "transferFunction",
    notIn: ["linear"],
    reason: "{colourModel=} is worked out from non-linear RGB: on linear values its lightness and saturation are far from what the eye sees",
    cite: nonLinear,
  },
  {
    formula: "isPicture(imageState)",
    reason: "{colourModel=}'s ranges end at the white of a picture: scene values above it fall outside them",
    cite: range,
  },
];

/** Whether light is on the colour space white, or is adapted to it. */
const ON_ITS_WHITE = 'sameWhite(adaptedWhiteChromaticity, colourSpaceWhitePoint) or not equalText(colourSpaceAdaptation, "none")';
/** A model whose greys are its white's takes light on that white: the encoding's own, or adapted to it
 * (CSS Color 4 adapts XYZ to Lab's D50 or Oklab's D65 before converting to either). */
export const onItsWhite = (cite: readonly Cite[]): Rule => ({
  formula: ON_ITS_WHITE,
  reason:
    "{colourModel=}'s greys have the {colourSpaceWhitePoint}: light on another white (its {adaptedWhiteChromaticity}) is adapted to it first, or its greys come out tinted",
  cite: [{ source: "css4", at: "10.10–10.11: XYZ adapted to the white Lab (D50) or Oklab (D65) uses, by linear Bradford, before converting" }, ...cite],
});

/** What a colour space defined on one white locks: that white, and light seen at another adapted to it, by
 * Bradford unless another adaptation is chosen. */
export const onFixedWhite = (white: string, cite: readonly Cite[]): Lock[] => {
  const { reason, cite: adapted } = onItsWhite(cite);
  return [
    { field: "colourSpaceWhitePoint", value: white, reason: `{colourModel=} is defined for {colourSpaceWhitePoint:${white}}`, cite },
    { field: "colourSpaceAdaptation", value: "bradford", when: [{ formula: `not (${ON_ITS_WHITE})`, reason, cite: adapted }], reason, cite: adapted },
  ];
};

/** A colour space of its own: no RGB primaries, no transfer function, and maybe a fixed white. */
export const ownSpace = (white: string | null, cite: readonly Cite[]): { locks: Lock[]; recommends: Rule[] } => ({
  locks: [
    { field: "primaries", value: "none", reason: "{colourModel=} is a colour space of its own, not worked out from RGB primaries", cite },
    { field: "transferFunction", value: "none", reason: "{colourModel=} has its own non-linearity: no transfer function applies", cite },
    ...(white === null ? [] : onFixedWhite(white, cite)),
  ],
  recommends: white === null ? [onItsWhite(cite)] : [],
});

// ─────────────────────────────────────────────────────────────── channels

/** A hue, in degrees. */
export const hue = (id = "h", name = "h", tex?: string): ChannelDef => ({ id, name, ...(tex === undefined ? {} : { tex }), range: [0, 360], angle: true });
export const percent = (id: string, name: string): ChannelDef => ({ id, name, range: [0, 100] });
/** Channels read in relative light reach eight times the white: CIE's L* there, and OKLab's L. */
const HEADROOM = 8;
export const CIE_L: ChannelDef = { id: "l", name: "L", range: [0, 116 * Math.cbrt(HEADROOM) - 16] };
export const OK_L: ChannelDef = { id: "l", name: "L", range: [0, Math.cbrt(HEADROOM)] };
/** Y′CbCr's: luma, and two colour differences around 0 (codes in the middle of the range). */
export const LUMA_CHROMA: [ChannelDef, ChannelDef, ChannelDef] = [
  { id: "y", name: "Y′", tex: "Y'", range: [0, 1] },
  { id: "cb", name: "Cb", tex: "C'_B", range: [-0.5, 0.5], signed: true },
  { id: "cr", name: "Cr", tex: "C'_R", range: [-0.5, 0.5], signed: true },
];

/** Where a hue is powerless: CSS Color 4 says so of its own models, at 1/100 000 of a chroma's or
 * saturation's range each time; taken so for the others. `at`: which of its models says it. */
export const powerless = (where: string, grey: readonly Num[], at: string): NonNullable<ColourModel["powerless"]> => ({
  where,
  grey,
  cite: [{ source: "css4", at: `4.4, powerless hues: ${at}` }],
});
export const AS_CSS = "1/100 000 of the chroma's range, as in its own models";
/** Two opponent channels beside a first whose angle is the model's hue. */
export const opponents = (first: string, a: string, b: string): Pick<ColourModel, "opponent" | "powerless"> => ({
  opponent: [1, 2],
  powerless: powerless(`sqrt(${a}^2 + ${b}^2) <= 0.000005`, [first, 0, 0], AS_CSS),
});

// ─────────────────────────────────────────────────────────────── elements

/** CIE 15's f of a tristimulus value over the white's: a cube root, linear near black. */
export const CIE_F: Pieces = { pieces: [{ upTo: "(6 / 29)^3", is: "x / (3 * (6 / 29)^2) + 4 / 29" }, { is: "cbrt(x)" }] };
/** CIE 1976 lightness L* of Y over the white's. */
export const CIE_LIGHTNESS: Pieces = { let: { f: CIE_F }, pieces: [{ is: "116 * f(x) - 16" }] };
/** Y, and CIE 1976 u′ = 4X / (X + 15Y + 3Z) and v′ = 9Y / (X + 15Y + 3Z), less the white's. */
export const CIE_UV: Element = {
  ratio: [
    [4, 0, 0],
    [0, 9, 0],
  ],
  over: [1, 15, 3],
  keep: [0, 1, 0],
};

/** The luma or luminance of R, G and B, weighed, then B and R beside it; and what B and R lie above it. */
const besideY = (kr: Num, kg: Num, kb: Num): Element => ({
  matrix: [
    [kr, kg, kb],
    [0, 0, 1],
    [1, 0, 0],
  ],
});
const LESS_Y: Element = {
  matrix: [
    [1, 0, 0],
    [-1, 1, 0],
    [-1, 0, 1],
  ],
};
/** Luma and two colour differences of non-linear R′G′B′, as the ITU-R's Recommendations give them, with
 * their numbers as each writes them: Y′ = kr·R′ + kg·G′ + kb·B′, C′B = (B′ − Y′) / db, C′R = (R′ − Y′) / dr. */
export const lumaChroma = (kr: Num, kg: Num, kb: Num, db: Num, dr: Num): Element[] => [
  besideY(kr, kg, kb),
  LESS_Y,
  { curves: [null, `x / (${db})`, `x / (${dr})`] },
];
/** Constant luminance's: the luminance of linear RGB through the curve `transfer`, and B′ and R′ less it,
 * each over twice the most it can be, below 0 (nb, nr) and above (pb, pr). */
export const constantLuminance = (kr: Num, kg: Num, kb: Num, transfer: Element): Element[] => [
  besideY(kr, kg, kb),
  transfer,
  LESS_Y,
  {
    curves: [
      null,
      { pieces: [{ upTo: 0, is: "x / (2 * nb)" }, { is: "x / (2 * pb)" }] },
      { pieces: [{ upTo: 0, is: "x / (2 * nr)" }, { is: "x / (2 * pr)" }] },
    ],
  },
];

/** What a luma and colour differences ask of their encoding: non-linear R′G′B′ on an RGB space, and the
 * primaries their standard (`cite`) gives them with, where it names any. */
export const lumaChromaRules = (primaries: string[], cite: readonly Cite[]): { requires: Rule[]; recommends: Rule[] } => ({
  requires: onRgbSpace,
  recommends: [
    {
      field: "transferFunction",
      notIn: ["linear"],
      reason:
        "{colourModel=} is worked out from non-linear R′G′B′: on linear values its luma is no luminance and its colour differences no chroma the eye sees",
      cite,
    },
    ...(primaries.length === 0
      ? []
      : [
          {
            field: "primaries" as const,
            in: primaries,
            reason: `{colourModel=} is standardised with ${primaries.map((id) => `{primaries:${id}}`).join(" or ")}`,
            cite,
          },
        ]),
  ],
});
