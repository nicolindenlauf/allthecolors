/**
 * Colour differences: ΔE ITP of ITU-R BT.2124, 720 · √(ΔI² + ΔT² + ΔP²) with T = 0.5 · Ct, P = Cp,
 * between two colours in ICtCp (BT.2100, PQ), 1 about a just noticeable difference; and CIE 1976's
 * ΔE*ab, the Euclidean distance in CIELAB.
 */
import bradford from "../blocks/chromatic-adaptation/bradford.ts";
import ictcp from "../blocks/colour-model/ictcp.ts";
import lab from "../blocks/colour-model/lab.ts";
import bt2020 from "../blocks/primaries/bt2020.ts";
import pq, { PQ } from "../blocks/transfer-function/pq.ts";
import d50 from "../blocks/white/d50.ts";
import d65 from "../blocks/white/d65.ts";
import type { Numbers } from "./chain/chain.ts";
import { seenIn } from "./chain/space.ts";
import type { Described } from "./described.ts";
import { figuresOf } from "./encodings/figures.ts";
import type { Encoding } from "./encodings/types.ts";
import type { Xy } from "./linear.ts";

export const DELTA_E_ITP: Described = {
  id: "delta-e-itp",
  name: { standard: "ΔE ITP" },
  definition:
    "The difference between two colours in ICtCp (BT.2100, PQ): 720 · √(ΔI² + ΔT² + ΔP²), T = 0.5 · Ct, P = Cp; 1 is about a just noticeable difference. Each colour is taken as it looks beside its own white: adapted to D65 by linear Bradford, that white's luminance at the one compared at. Light PQ holds nothing of, below 0 or above 10 000 cd/m², is measured on its curve carried on, mirrored below 0. How far each step of a conversion moved a colour, and what a view's output shows against what was asked for.",
  cite: [{ source: "bt2124", at: "annex 1" }, { source: "bt2100" }],
};
export const DELTA_E_AB: Described = {
  id: "delta-e-ab",
  name: { standard: "ΔE*ab (CIE 1976)" },
  definition:
    "The difference between two colours in CIELAB: √(ΔL*² + Δa*² + Δb*²), the Euclidean distance. What Glasbey et al. measure their colours by, as a display shows them: in CIELAB on D50, L* 0 the light of its code 0, 100 its white.",
  cite: [
    { source: "cie15", secondHand: true },
    { source: "glasbey2007", at: "eq. 2" },
  ],
};
/** What of this module the Science section lists (described.ts). */
export const METHODS = [DELTA_E_ITP, DELTA_E_AB];

const ENDLESS = { ...pq, curve: { ...PQ, to: undefined, mirror: true as const } };
/** Light (absolute XYZ, cd/m²) as ΔE ITP measures it: seen beside a white of chromaticity `on` at
 * `adopted` cd/m², its ICtCp with that white at `at` cd/m² on D65. */
export const itpOf = (on: Xy, adopted: number, at: number): ((light: Numbers) => Numbers) =>
  seenIn({
    model: ictcp,
    transfer: ENDLESS,
    primaries: bt2020,
    white: d65.xy,
    seenAt: on,
    cones: bradford.cones!,
    black: 0,
    one: 1,
    times: at / adopted,
    picture: true,
    values: {},
  }).link.go;

/** The same of an encoding's light: seen beside its adopted white, that at `at` cd/m², its own luminance
 * unless given. */
export const itpIn = (e: Encoding, at?: number): ((light: Numbers) => Numbers) => {
  const { seenAt, adoptedLuminance } = figuresOf(e);
  return itpOf(seenAt, adoptedLuminance, at ?? adoptedLuminance);
};

/** Light a display shows (absolute XYZ, cd/m²) as ΔE*ab measures it: its CIELAB on D50, from the
 * display's black to its white, both of its chromaticity `on`. */
export const labOf = (on: Xy, black: number, white: number): ((light: Numbers) => Numbers) =>
  seenIn({ model: lab, transfer: null, primaries: null, white: d50.xy, seenAt: on, cones: bradford.cones!, black, one: white, picture: true, values: {} }).link
    .go;

export const deltaEitp = (a: Numbers, b: Numbers) => 720 * Math.hypot(a[0] - b[0], 0.5 * (a[1] - b[1]), a[2] - b[2]);
export const deltaEab = (a: Numbers, b: Numbers) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
