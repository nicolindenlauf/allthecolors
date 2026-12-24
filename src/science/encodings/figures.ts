/**
 * A colour image encoding as its arithmetic takes it (chain/space.ts): every field as the calculations
 * take it (fields.ts), its building blocks looked up, its chromaticities as numbers (measured.ts).
 * Worked out once per encoding (they are never changed in place).
 */
import type { PrimariesXy } from "../../blocks/define.ts";
import { COLOUR_MODELS, IMAGE_STATES, OPERATORS, TRANSFER_FUNCTIONS } from "../../blocks/registry.ts";
import { takesSignal, type Frame } from "../chain/space.ts";
import type { Xy } from "../linear.ts";
import { FIELDS, takenOf } from "./fields.ts";
import { primariesXy, whiteXy } from "./measured.ts";
import type { Encoding, FieldId } from "./types.ts";

export type Figures = Frame & {
  /** The luminance (cd/m²) of its diffuse white. */
  adoptedLuminance: number;
  /** Its reference medium: a picture's; a scene's is what stands in for one. */
  medium: { white: number; black: number; whitePoint: Xy };
  /** The primaries bounding its medium's gamut; null where it has none. */
  gamut: PrimariesXy | null;
};

/** Whether an encoding's numbers are absolute (cd/m² of their own): its model says so, or its transfer
 * function, where the model's numbers go through it. */
export const isAbsolute = (e: Encoding): boolean => {
  const model = COLOUR_MODELS.of(e.colourModel);
  return model.absolute === true || (takesSignal(model.chain) && TRANSFER_FUNCTIONS.get(e.transferFunction)?.absolute === true);
};

const made = new WeakMap<Encoding, Figures>();
export const figuresOf = (e: Encoding): Figures => {
  let figures = made.get(e);
  if (figures === undefined) {
    const taken = takenOf(e);
    const white = (id: FieldId): Xy => {
      const xy = whiteXy(taken[id]);
      if (xy === null) throw new Error(`The encoding has no ${id}`);
      return xy;
    };
    const numbers = Object.fromEntries(FIELDS.flatMap(({ id, value }) => (value === "choice" ? [] : [[id, Number(taken[id])]]))) as Record<FieldId, number>;
    const picture = IMAGE_STATES.of(e.imageState).picture;
    const black = picture && !isAbsolute(e) ? numbers.mediumBlackLuminance : 0;
    figures = {
      model: COLOUR_MODELS.of(e.colourModel),
      transfer: TRANSFER_FUNCTIONS.get(e.transferFunction) ?? null,
      primaries: primariesXy(taken.primaries),
      white: white("colourSpaceWhitePoint"),
      seenAt: white("adaptedWhiteChromaticity"),
      cones: OPERATORS.get(taken.colourSpaceAdaptation)?.cones ?? null,
      black,
      one: numbers.colourSpaceWhiteLuminance,
      picture,
      values: { ...numbers, valuesBlack: black },
      adoptedLuminance: numbers.adoptedWhiteLuminance,
      medium: { white: numbers.mediumWhiteLuminance, black: numbers.mediumBlackLuminance, whitePoint: white("mediumWhiteChromaticity") },
      gamut: primariesXy(taken.colourGamut),
    };
    made.set(e, figures);
  }
  return figures;
};
