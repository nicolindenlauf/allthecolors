/**
 * The building blocks an encoding's fields and a conversion's steps choose, by kind: each a file in
 * its kind's folder (define.ts says what one is). Adding one is adding its file; nothing here or
 * elsewhere names it.
 */
import { collect, type Files } from "./collect.ts";
import type { ColourModel, DigitalEncoding, ImageState, Operator, Primaries, TransferFunction, Undone, White } from "./define.ts";
import type { OperatorParam, Side } from "../science/encodings/types.ts";

// ── what an encoding's fields choose
export const COLOUR_MODELS = collect("colour model", import.meta.glob("./colour-model/*.ts", { eager: true }) as Files<ColourModel>);
export const PRIMARIES = collect("set of primaries", import.meta.glob("./primaries/*.ts", { eager: true }) as Files<Primaries>);
export const WHITES = collect("white", import.meta.glob("./white/*.ts", { eager: true }) as Files<White>);
export const TRANSFER_FUNCTIONS = collect("transfer function", import.meta.glob("./transfer-function/*.ts", { eager: true }) as Files<TransferFunction>);
export const DIGITAL_ENCODINGS = collect("digital encoding method", import.meta.glob("./digital-encoding/*.ts", { eager: true }) as Files<DigitalEncoding>);
export const IMAGE_STATES = collect("image state", import.meta.glob("./image-state/*.ts", { eager: true }) as Files<ImageState>);
// ── what a conversion's steps choose, one registry over the four: an operator may perform several

/** An operator run backwards, an operator of its own: what it says of the one encoding it then says of
 * the other. */
const backwards = (operator: Operator, { name, short, order, definition, label }: Undone): Operator => {
  const swapped = <T extends { side: Side }>(rule: T): T => ({ ...rule, side: rule.side === "from" ? "to" : "from" });
  return {
    ...operator,
    id: `${operator.id}-inverse`,
    name,
    short,
    order,
    definition,
    inverse: undefined,
    undoes: { operator, label },
    requires: operator.requires?.map(swapped),
    recommends: operator.recommends?.map(swapped),
    params: operator.params?.map(
      (p) => ({ ...p, applies: p.applies?.map(swapped), ...(p.unset === undefined ? {} : { unset: swapped(p.unset) }) }) as OperatorParam,
    ),
  };
};
const written = {
  ...import.meta.glob("./chromatic-adaptation/*.ts", { eager: true }),
  ...import.meta.glob("./appearance/*.ts", { eager: true }),
  ...import.meta.glob("./tone-mapping/*.ts", { eager: true }),
  ...import.meta.glob("./gamut-mapping/*.ts", { eager: true }),
} as Files<Operator>;
export const OPERATORS = collect("operator", written, (operator): Operator[] =>
  operator.inverse === undefined ? [operator] : [operator, backwards(operator, operator.inverse)],
);
