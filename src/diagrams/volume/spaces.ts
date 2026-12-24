/** The spaces the volume is drawn in: ITP (BT.2124's ICtCp, T halved: a distance is ΔE ITP / 720), and
 * OKLab with its white at 203 cd/m². Each takes light as bright as it is, and has its axes. */
import bradford from "../../blocks/chromatic-adaptation/bradford.ts";
import oklab from "../../blocks/colour-model/oklab.ts";
import d65 from "../../blocks/white/d65.ts";
import type { Choice } from "../../library/schema.ts";
import type { Numbers } from "../../science/chain/chain.ts";
import { seenIn } from "../../science/chain/space.ts";
import { itpOf } from "../../science/delta-e.ts";
import { DEFAULT_WHITE_LUMINANCE, figuresOf, type Encoding } from "../../science/encodings/index.ts";
import type { Vec3, Xy } from "../../science/linear.ts";

export type Space = Choice & {
  /** Light (absolute XYZ, cd/m²) as its coordinates, adapted to its white from the one it is seen at. */
  of: (seenAt: Xy) => (light: Numbers) => Numbers;
  /** Its coordinates as [across, up, across]: the second, the first (lightness), the third the other way. */
  place: (coords: Numbers) => Vec3;
  /** Its name and its axes', the lightness one first, as the drawing says them. */
  short: string;
  axes: readonly [string, string, string];
};

export const SPACES: [Space, ...Space[]] = [
  {
    id: "itp",
    name: { standard: "ITP (ICtCp, BT.2124)" },
    short: "ITP",
    axes: ["I", "T", "P"],
    definition: "BT.2100's ICtCp with Ct halved, as BT.2124 measures ΔE ITP: a distance of 1/720 is one ΔE ITP. Absolute: 10 000 cd/m² is I 1.",
    cite: [{ source: "bt2124" }, { source: "bt2100", at: "table 7" }],
    of: (seenAt) => itpOf(seenAt, 1, 1),
    place: ([i, ct, cp]) => [0.5 * ct, i, -cp],
  },
  {
    id: "oklab",
    name: { standard: "OKLab (white at 203 cd/m²)" },
    short: "OKLab",
    axes: ["L", "a", "b"],
    definition: "Ottosson's perceptual space, its lightness 1 at 203 cd/m² (BT.2408's HDR reference white) and 0 at no light.",
    cite: [{ source: "oklab" }, { source: "bt2408" }],
    of: (seenAt) =>
      seenIn({
        model: oklab,
        transfer: null,
        primaries: null,
        white: d65.xy,
        seenAt,
        cones: bradford.cones!,
        black: 0,
        one: DEFAULT_WHITE_LUMINANCE,
        picture: true,
        values: {},
      }).link.go,
    place: ([l, a, b]) => [a, l, -b],
  },
];
export const spaceOf = (id: unknown): Space => SPACES.find((space) => space.id === id) ?? SPACES[0];

/** Where light in an encoding (the view's output) sits in the volume. */
export const placeIn = (space: Space, e: Encoding) => {
  const numbers = space.of(figuresOf(e).seenAt);
  return (light: Vec3): Vec3 => space.place(numbers(light));
};
