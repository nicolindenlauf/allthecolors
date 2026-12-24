/**
 * What a view's output holds, and its colours in it: what every diagram is drawn from.
 *
 * The diagrams draw the output's light (its colours decoded, absolute XYZ, cd/m²) and, behind it, what
 * the output can hold: each chromaticity as pure as the output holds it and as bright, up to the
 * palette's peak, or as a diagram asks, the most the output holds. Their light only: the page draws it
 * for your display, from the output encoding through the display conversion, so nothing here depends on
 * your display.
 *
 * Beside it, what each encoding the view is in holds (the input, working and output ones, your
 * display's added as the page draws it): one drawing for those a diagram draws the same, their roles
 * together. An encoding no primaries bound (a scene in XYZ) has none.
 */
import rgb from "../blocks/colour-model/rgb.ts";
import { PRIMARIES } from "../blocks/registry.ts";
import linear from "../blocks/transfer-function/linear.ts";
import type { Choice, Setting } from "../library/schema.ts";
import type { Link } from "../science/chain/chain.ts";
import { seenIn } from "../science/chain/space.ts";
import { deltaEitp, itpIn } from "../science/delta-e.ts";
import { alikeIn, FIELD_IDS, fieldOf, figuresOf, isAbsolute, type Encoding } from "../science/encodings/index.ts";
import { adaptation, chromaticityXyz, invert, mulVec, onWhite, rgbToXyz, sameXy, type Chromaticities, type Vec3, type Xy } from "../science/linear.ts";
import { isNoticeable, lightsOf, type Stage } from "../science/pipeline.ts";
import type { DiagramInput } from "./define.ts";

// ─────────────────────────────────────────────────────────────── its colours

/** A colour as a diagram marks it: its light (absolute XYZ, cd/m²), and how far (ΔE ITP) gamut mapping, or
 * the output's values (their bit depth, their range), moved it, whichever moved it more. Tone mapping is
 * left out: it is the point of an HDR rendering. */
export type Mark = { xyz: Vec3; moved: number };
export const marksOf = (shown: Stage): Mark[] =>
  lightsOf(shown).map((xyz, i) => ({ xyz, moved: Math.max(shown.record?.colours[i].gamutMapping.moved ?? 0, shown.stored[i]) }));
/** What a ringed mark is, in a legend. */
export const RINGED =
  "a colour gamut mapping, or the output's values, moved by ΔE ITP 1 or more, a just noticeable difference (what moved it, the stages say under each)";

/** Where the rest of a legend is: the drawing says it of what is hovered (ui/legend.tsx). */
export const ON_HOVER = "Hover a gamut, a colour or anything else drawn: it stands out, and says what it is.";

/** Whether light in an encoding is a grey: less than a just noticeable difference from the grey as
 * intense, so its hue tells nothing. */
export const greyIn = (e: Encoding) => {
  const itp = itpIn(e);
  return (light: Vec3) => {
    const seen = itp(light);
    return !isNoticeable(deltaEitp(seen, [seen[0], 0, 0]));
  };
};

// ─────────────────────────────────────────────────────────────── the encodings in play

/** What an encoding is to a view: what its seeds are in, it works in, it outputs; your display's. */
export type Role = "input" | "working" | "output" | "your display";
/** What a diagram draws of encodings in play, and whose it is. */
export type Together<T> = { roles: Role[]; of: T };
/** One more drawn: its role beside theirs where one is drawn the same (`same`), else made, after them. */
export const joined = <T>(drawn: readonly Together<T>[], role: Role, same: (each: T) => boolean, make: () => T): Together<T>[] => {
  const at = drawn.findIndex((each) => same(each.of));
  return at < 0 ? [...drawn, { roles: [role], of: make() }] : drawn.map((each, i) => (i === at ? { ...each, roles: [...each.roles, role] } : each));
};
/** What a diagram draws of each encoding the view is in, in its order (your display's is the page's: drawn,
 * not worked out), those drawn the same together; of one it has nothing to draw of (null), nothing. */
export const inPlay = <T>({ input, working, shown }: DiagramInput, draws: (e: Encoding) => T | null, same: (a: T, b: T) => boolean): Together<T>[] =>
  (
    [
      ["input", input],
      ["working", working],
      ["output", shown.encoding],
    ] as const
  ).reduce<Together<T>[]>((drawn, [role, e]) => {
    const of = draws(e);
    return of === null
      ? drawn
      : joined(
          drawn,
          role,
          (other) => same(other, of),
          () => of,
        );
  }, []);
/** "input, working (AP1)": whose, and what of theirs. */
export const labelOf = (roles: readonly Role[], what: string) => `${roles.join(", ")} (${what})`;

// ─────────────────────────────────────────────────────────────── its gamuts

/** Primaries by their usual name ("BT.709", "P3"), else "own". */
type Three = Omit<Chromaticities, "white">;
export const samePrimaries = (a: Three, b: Three) => sameXy(a.red, b.red) && sameXy(a.green, b.green) && sameXy(a.blue, b.blue);
export const primariesName = (c: Three) => {
  const named = PRIMARIES.all.find((p) => samePrimaries(p, c));
  return named?.short ?? named?.name.standard ?? "own";
};

/** What primaries hold: they and their white, as light shows them, from their black to the most a channel
 * of them gives (cd/m², at their white). */
export type Solid = { primaries: Chromaticities; black: number; ceiling: number };
/** From light (absolute XYZ, cd/m²) to a solid's linear RGB, 0 to 1 each, and back. */
export const rgbOn = ({ primaries, black, ceiling }: Solid): Link => {
  const { white } = primaries;
  return seenIn({ model: rgb, transfer: linear, primaries, white, seenAt: white, cones: null, black, one: ceiling, picture: true, values: {} }).link;
};

/** An encoding's colour gamut, on its medium's white: from the light its values' 0 is to its medium's white
 * (a scene's, its diffuse white); null where it has none. */
export const gamutOf = (e: Encoding): Solid | null => {
  const { gamut, medium, black } = figuresOf(e);
  return gamut === null ? null : { primaries: onWhite(gamut, medium.whitePoint), black, ceiling: medium.white };
};
/** Its colour space's RGB (the container), its primaries and white as its light shows them, up to its
 * signal's range (PQ's 10 000 cd/m²; else its medium's white); null where it has none. */
export const containerOf = (e: Encoding): Solid | null => {
  const { primaries, white, seenAt, cones, black, one, medium } = figuresOf(e);
  if (primaries === null) return null;
  const adapted = cones === null || sameXy(white, seenAt) ? null : adaptation(cones, white, seenAt);
  const lit = (xy: Xy): Xy => {
    if (adapted === null) return xy;
    const [X, Y, Z] = mulVec(adapted, chromaticityXyz(xy));
    return [X / (X + Y + Z), Y / (X + Y + Z)];
  };
  return {
    primaries: { red: lit(primaries.red), green: lit(primaries.green), blue: lit(primaries.blue), white: lit(white) },
    black,
    ceiling: isAbsolute(e) ? one : medium.white,
  };
};

// ─────────────────────────────────────────────────────────────── the backdrop

/** What an encoding holds, for the backdrops: the solids its light stays in (its gamut, up to a peak where
 * a backdrop has one, and its container), and the encoding: what its light is in, and drawn from on your
 * display. */
export type Volume = { solids: Solid[]; encoding: Encoding };

/** `peak`: the brightest it goes, over its black, 1 its diffuse white; null: as bright as it does. */
export const volumeOf = (encoding: Encoding, peak: number | null): Volume | null => {
  const [gamut, container] = [gamutOf(encoding), containerOf(encoding)];
  if (gamut === null) return null;
  const { black, ceiling } = gamut;
  const top = peak === null ? ceiling : Math.min(ceiling, black + peak * (figuresOf(encoding).adoptedLuminance - black));
  return { solids: [{ ...gamut, ceiling: top }, ...(container === null ? [] : [container])], encoding };
};
/** An encoding's fields but those saying how its colours are written. */
const HOW_SEEN = FIELD_IDS.filter((id) => fieldOf(id).group !== "colour space encoding");
/** Whether two hold the same light, seen the same. */
export const sameVolume = (a: Volume, b: Volume) => JSON.stringify(a.solids) === JSON.stringify(b.solids) && alikeIn(a.encoding, b.encoding, HOW_SEEN);

/** A channel of a solid: how much of it is in light (a row over XYZ), its black, and the most it gives. */
type Bound = { row: Vec3; black: number; ceiling: number };
const prepared = new WeakMap<Volume, { white: Vec3; bounds: Bound[] }>();
const prepare = (volume: Volume) => {
  let made = prepared.get(volume);
  if (made === undefined) {
    const { solids } = volume;
    const bounds = solids.flatMap(({ primaries, black, ceiling }) => invert(rgbToXyz(primaries)).map((row) => ({ row, black, ceiling })));
    prepared.set(volume, (made = { white: chromaticityXyz(solids[0].primaries.white), bounds }));
  }
  return made;
};
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * The brightest light (absolute XYZ, cd/m²) of a chromaticity a volume holds: moved toward its white
 * until inside each of its solids (`purest`: as far from white as the volume goes in that direction, for
 * a hue), as bright as the first channel to give its most lets it be.
 */
export const brightestIn = (xy: Xy, volume: Volume, purest = false): Vec3 => {
  const { white, bounds } = prepare(volume);
  const off = chromaticityXyz(xy).map((c, i) => c - white[i]) as Vec3;
  // Along white + t · off, how much of each channel is in it: at + t · by.
  const channels = bounds.map(({ row, black, ceiling }) => ({ at: dot(row, white), by: dot(row, off), black, ceiling }));
  let t = purest ? Infinity : 1;
  // Whichever gives its most first, none gives less than its black.
  for (const low of channels)
    for (const top of low.black === 0 ? [low] : channels) {
      const lost = low.black * top.by - top.ceiling * low.by;
      if (lost > 0) t = Math.min(t, Math.max(0, (top.ceiling * low.at - low.black * top.at) / lost));
    }
  // Toward white itself there is no way off it.
  if (t === Infinity) t = 0;
  let k = Infinity;
  for (const { at, by, ceiling } of channels) if (at + t * by > 0) k = Math.min(k, ceiling / (at + t * by));
  return white.map((c, i) => k * (c + t * off[i])) as Vec3;
};

/** How bright a palette gets on its output: the most a channel of its gamut gives in any colour, over its
 * black, 1 its diffuse white's; 1 where none is noticeably above its black, or it has no gamut. */
export const palettePeak = (shown: Stage): number => {
  const gamut = gamutOf(shown.encoding);
  if (gamut === null) return 1;
  const { go, back } = rgbOn(gamut);
  const itp = itpIn(shown.encoding);
  const black = itp(back([0, 0, 0]));
  const lit = lightsOf(shown).filter((light) => isNoticeable(deltaEitp(itp(light), black)));
  if (lit.length === 0) return 1;
  return (Math.max(...lit.flatMap((light) => go(light))) * (gamut.ceiling - gamut.black)) / (figuresOf(shown.encoding).adoptedLuminance - gamut.black);
};

// ─── the setting of every diagram with a backdrop

const BACKDROPS: Choice[] = [
  {
    id: "palette",
    name: { standard: "Up to the palette's peak in the output" },
    definition: "As bright as the palette's brightest colour, so the two compare.",
  },
  { id: "view", name: { standard: "Up to the most the output takes" }, definition: "As bright as the output can show each chromaticity." },
];
/** How bright a diagram's backdrop is drawn: brightness is what such a diagram leaves out, so this is a
 * choice of what to compare with, not something it plots. */
export const backdropSetting: Setting = {
  id: "backdrop",
  name: { standard: "Backdrop brightness" },
  note: "How bright the backdrop (the wheel's ring, the chromaticity diagram's horseshoe) is drawn, as your display shows it. The diagram itself leaves brightness out.",
  type: { is: "choice", options: BACKDROPS },
  default: "palette",
};
/** The peak it asks of a volume (volumeOf's). */
export const backdropPeak = (backdrop: unknown, shown: Stage): number | null => (backdrop === "view" ? null : palettePeak(shown));
