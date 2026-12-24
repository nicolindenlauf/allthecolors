/**
 * Chromaticities given as numbers where a field otherwise names a building block (Field.measured): a
 * white, primaries, or the real colours bounding a medium's gamut, as a display's are measured or as it
 * declares them (its EDID). An encoding holds them as it holds every value of a choice field, as text: their numbers in a line, each as JavaScript writes it, so the same
 * chromaticities are always the same text ("0.3134 0.3291"; primaries, red's x and y, green's, blue's:
 * "0.68 0.32 0.265 0.69 0.15 0.06"). A library file writes them as numbers (library/values.ts).
 *
 * Every chromaticity a field gives, an option's or numbers, is read here: one reading for the
 * calculations (figures.ts), the rules (rules.ts), the checks and the page.
 */
import type { PrimariesXy } from "../../blocks/define.ts";
import { PRIMARIES, WHITES } from "../../blocks/registry.ts";
import type { Xy } from "../linear.ts";
import type { Measured } from "./types.ts";

const CORNERS = ["red", "green", "blue"] as const;
const COUNT: Record<Measured, number> = { white: 2, gamut: 6, primaries: 6 };
/** What the numbers are, in words. */
export const MEASURED_WORDS: Record<Measured, string> = {
  white: "x and y",
  gamut: "red's x and y, green's and blue's",
  primaries: "red's x and y, green's and blue's",
};

/** A value's numbers, where it is numbers in a line (an option's id isn't); null where not. */
export const numbersIn = (value: unknown): number[] | null => {
  if (typeof value !== "string" || value === "") return null;
  const numbers = value.split(" ").map((part) => (part === "" ? NaN : Number(part)));
  return numbers.every(Number.isFinite) ? numbers : null;
};

/** Chromaticities as an encoding holds them: a white's, primaries', or their numbers in that order. */
export const measuredText = (xy: readonly number[] | PrimariesXy): string => ("red" in xy ? CORNERS.flatMap((corner) => xy[corner]) : xy).map(String).join(" ");

/** A real colour's chromaticity: its X, Y and Z none below 0, its Y above (a chromaticity of Y 0 has
 * no XYZ). */
const real = ([x, y]: Xy) => x >= 0 && y > 0 && x + y <= 1;

/** What is wrong with a value given as numbers of a kind; null where nothing is. They are as many as
 * the kind has, written as they read (one text for the same numbers), each a real colour's
 * chromaticity unless they are primaries (ACES's and DaVinci Wide Gamut's are imaginary ones), and
 * three not on one line (which bound no gamut, and have no RGB). */
export const measuredProblem = (kind: Measured, value: unknown): string | null => {
  const numbers = numbersIn(value);
  if (numbers === null || numbers.length !== COUNT[kind]) return `numbers are ${COUNT[kind]}: ${MEASURED_WORDS[kind]}`;
  const text = measuredText(numbers);
  if (text !== value) return `numbers are written as they read: ${text}`;
  const xys = Array.from({ length: numbers.length / 2 }, (_, i): Xy => [numbers[2 * i], numbers[2 * i + 1]]);
  const unreal = kind === "primaries" ? undefined : xys.find((xy) => !real(xy));
  if (unreal !== undefined) return `(${unreal.join(", ")}) is no real colour's chromaticity: x at least 0, y above 0, x + y at most 1`;
  if (kind === "white") return null;
  const [[rx, ry], [gx, gy], [bx, by]] = xys;
  return (gx - rx) * (by - ry) - (bx - rx) * (gy - ry) === 0 ? "the three lie on one line: they bound no gamut" : null;
};

/** A white's chromaticity: a white's id (blocks/white), or numbers given; null where it is neither. */
export const whiteXy = (value: unknown): Xy | null => {
  const block = WHITES.get(value);
  if (block !== undefined) return block.xy;
  return measuredProblem("white", value) === null ? (numbersIn(value) as unknown as Xy) : null;
};

/** Primaries' chromaticities, or those bounding a gamut: a set's id (blocks/primaries), or numbers
 * given; null where neither. */
export const primariesXy = (value: unknown): PrimariesXy | null => {
  const block = PRIMARIES.get(value);
  if (block !== undefined) return { red: block.red, green: block.green, blue: block.blue };
  if (measuredProblem("primaries", value) !== null) return null;
  const [rx, ry, gx, gy, bx, by] = numbersIn(value)!;
  return { red: [rx, ry], green: [gx, gy], blue: [bx, by] };
};

/** Numbers given, in words ("x 0.3134, y 0.3291"); null where the value isn't any. */
export const measuredWords = (value: unknown): string | null => {
  const white = whiteXy(value);
  if (white !== null && WHITES.get(value) === undefined) return `x ${white[0]}, y ${white[1]}`;
  const primaries = PRIMARIES.get(value) === undefined ? primariesXy(value) : null;
  return primaries === null ? null : CORNERS.map((corner) => `${corner} (${primaries[corner].join(", ")})`).join(", ");
};
