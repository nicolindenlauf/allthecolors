/**
 * A colour's hue, whatever its colour model: the model's own where it has one (an angle among its
 * channels), the angle of its two opponent channels (ICtCp's Ct and Cp), or its polar form's (RGB's
 * HSL, CIELAB's CIELCh, OKLab's OKLCh, …). The formulas' hue() and withHue() and the hue wheel read
 * and turn hues here.
 */
import { COLOUR_MODELS } from "../blocks/registry.ts";
import type { Numbers } from "./chain/chain.ts";
import { intern, modelName, withModel } from "./colour.ts";
import type { Described } from "./described.ts";
import { greyOf, hueIndexOf, turn, type Encoding } from "./encodings/index.ts";

export const POWERLESS_HUE: Described = {
  id: "powerless-hue",
  name: { standard: "Powerless hue" },
  definition:
    "A grey has no hue: what a conversion gives as one is the noise of its arithmetic. CSS Color 4 takes a hue for powerless where the chroma or saturation beside it is 1/100 000 of its range or less (each of its colour models gives its own figure), and the chroma for 0 then. So here, for the models CSS doesn't have too: such a colour's hue is 0.",
  cite: [
    { source: "css4", at: "4.4: powerless colour components; hsl(), hwb(), lch(), oklch(): powerless hue ε" },
    { source: "csshdr", at: "jzczhz(): powerless hue ε" },
  ],
};
/** What of this module the Science section lists (described.ts). */
export const METHODS = [POWERLESS_HUE];

const DEG = 180 / Math.PI;

const opponentOf = (e: Encoding) => COLOUR_MODELS.of(e.colourModel).opponent;

/** Where an encoding's hues are read: itself, or with its model's polar form. Throws for a model
 * with no hue at all. */
export const hueForm = (e: Encoding): Encoding => {
  if (hueIndexOf(e) >= 0 || opponentOf(e) !== undefined) return intern(e);
  const { id, polar } = COLOUR_MODELS.of(e.colourModel);
  if (polar === undefined) throw new Error(`${modelName(id)} has no hue, nor a polar form with one`);
  return withModel(e, polar);
};

/** The hue (degrees) of coordinates in an encoding that has hues (hueForm's); a grey's 0. */
export const hueOf = (e: Encoding, coords: Numbers): number => {
  if (greyOf(e, coords) !== null) return 0;
  const at = hueIndexOf(e);
  if (at >= 0) return turn(coords[at]);
  const [a, b] = opponentOf(e)!;
  return turn(Math.atan2(coords[b], coords[a]) * DEG);
};

/** Coordinates turned to a hue, the rest as they were (two opponent channels: their length kept). */
export const atHue = (e: Encoding, coords: Numbers, degrees: number): Numbers => {
  const at = hueIndexOf(e);
  if (at >= 0) return coords.map((c, i) => (i === at ? turn(degrees) : c));
  const [a, b] = opponentOf(e)!;
  const length = Math.hypot(coords[a], coords[b]);
  return coords.map((c, i) => (i === a ? length * Math.cos(degrees / DEG) : i === b ? length * Math.sin(degrees / DEG) : c));
};
