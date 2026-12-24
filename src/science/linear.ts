/**
 * Linear algebra on 3-vectors and 3×3 matrices, the RGB-to-XYZ matrix of a set of primaries (SMPTE
 * RP 177), and von Kries adaptation in a cone-like space. No dependencies: the calculation workers
 * and the page import it alike, and so do the building blocks, which have the figures (blocks/).
 */
import type { Described } from "./described.ts";

export type Vec3 = [number, number, number];
export type Mat3 = [Vec3, Vec3, Vec3];
/** A matrix of any size, by rows. */
export type Matrix = readonly (readonly number[])[];
/** A chromaticity, CIE 1931 xy. */
export type Xy = readonly [number, number];
/** An RGB space's primaries and white. */
export type Chromaticities = { red: Xy; green: Xy; blue: Xy; white: Xy };

export function mulVec(m: Mat3, v: Readonly<Vec3>): Vec3;
export function mulVec(m: Matrix, v: readonly number[]): number[];
export function mulVec(m: Matrix, v: readonly number[]): number[] {
  // Three by three, which nearly all are, written out: every colour goes through several.
  if (m.length === 3 && v.length === 3)
    return [
      m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
      m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
      m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
    ];
  return m.map((row) => row.reduce((sum, c, i) => sum + c * v[i], 0));
}

export const transpose = <M extends Matrix>(m: M): M => m[0].map((_, j) => m.map((row) => row[j])) as unknown as M;

export const mulMat = <M extends Matrix>(a: M, b: M): M => {
  const columns = transpose(b);
  return a.map((row) => columns.map((column) => row.reduce((sum, c, i) => sum + c * column[i], 0))) as unknown as M;
};

export const diag = (v: Vec3): Mat3 => [
  [v[0], 0, 0],
  [0, v[1], 0],
  [0, 0, v[2]],
];

/** A matrix's inverse (Gauss and Jordan's elimination, on the greatest number left in each column). */
export const invert = <M extends Matrix>(m: M): M => {
  const n = m.length;
  const rows = m.map((row, i) => [...row, ...m.map((_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < n; c++) {
    let greatest = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(rows[r][c]) > Math.abs(rows[greatest][c])) greatest = r;
    [rows[c], rows[greatest]] = [rows[greatest], rows[c]];
    const pivot = rows[c][c];
    if (pivot === 0) throw new Error("the matrix has no inverse (primaries on a line?)");
    rows[c] = rows[c].map((v) => v / pivot);
    for (let r = 0; r < n; r++) {
      const k = rows[r][c];
      if (r !== c && k !== 0) rows[r] = rows[r].map((v, i) => v - k * rows[c][i]);
    }
  }
  return rows.map((row) => row.slice(n)) as unknown as M;
};

export const scale = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];

/** XYZ of a chromaticity at luminance Y: for a white or a real colour (it divides by y, so it has
 * no light where y = 0 and the opposite one where y < 0; chromaticityXyz has one for every
 * chromaticity). */
export const xyToXYZ = ([x, y]: Xy, Y = 1): Vec3 => [(x * Y) / y, Y, ((1 - x - y) * Y) / y];

/** A chromaticity's light with X + Y + Z = 1: its chromaticity coordinates x, y, z = 1 − x − y
 * (CIE 15). Every chromaticity has one, imaginary primaries' below y = 0 (DaVinci Wide Gamut's and
 * ACES AP0's blue) too: the direction of its light wherever luminance has no sign to give it. */
export const chromaticityXyz = ([x, y]: Xy): Vec3 => [x, y, 1 - x - y];

/** The chromaticity of XYZ; null for no light, which has none. */
export const xyOf = ([X, Y, Z]: Vec3): Xy | null => {
  const sum = X + Y + Z;
  return sum > 0 ? [X / sum, Y / sum] : null;
};

const RGB_TO_XYZ: Described = {
  id: "rgb-to-xyz",
  name: { standard: "RGB to XYZ" },
  definition:
    "The matrix from linear RGB to CIE XYZ, made of its primaries' and white's chromaticities: each primary's XYZ scaled so that RGB 1, 1, 1 is the white, M = P · diag(P⁻¹ · W). Every colour with RGB primaries goes through it, and its inverse, to and from XYZ.",
  cite: [
    { source: "rp177", secondHand: true },
    { source: "cie15", secondHand: true },
  ],
};
/** What of this module the Science section lists (described.ts). */
export const METHODS = [RGB_TO_XYZ];

/** SMPTE RP 177: M = P · diag(P⁻¹ · W), P the primaries' chromaticity coordinates x, y, z as
 * columns, W the white's XYZ (Y = 1). RGB 1, 1, 1 gives the white, without any adaptation. */
export const rgbToXyz = ({ red, green, blue, white }: Chromaticities): Mat3 => {
  const P = transpose<Mat3>([chromaticityXyz(red), chromaticityXyz(green), chromaticityXyz(blue)]);
  return mulMat(P, diag(mulVec(invert(P), xyToXYZ(white))));
};

// ─────────────────────────────────────────────────────────────── chromatic adaptation

/** Von Kries adaptation from white `from` to white `to`, full (D = 1): M⁻¹ · diag(M·W_to / M·W_from) · M. */
export const adaptation = (cone: Mat3, from: Xy, to: Xy): Mat3 => {
  const s = mulVec(cone, xyToXYZ(from));
  const d = mulVec(cone, xyToXYZ(to));
  return mulMat(invert(cone), mulMat(diag([d[0] / s[0], d[1] / s[1], d[2] / s[2]]), cone));
};

/** Two chromaticities the same: published figures (a white, a primary), compared as published. */
export const sameXy = (a: Xy, b: Xy) => a[0] === b[0] && a[1] === b[1];

/** An RGB space's chromaticities: a set of primaries (a block's, say) on a white. */
export const onWhite = ({ red, green, blue }: Omit<Chromaticities, "white">, white: Xy): Chromaticities => ({ red, green, blue, white });
