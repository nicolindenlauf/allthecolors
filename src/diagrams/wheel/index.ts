/**
 * The hue wheel: each colour's hue, read in the colour model the formula's palette came out in (its
 * polar form, for one without a hue), or in the model the diagram names, inside a ring of every hue
 * as pure as each encoding the view is in holds it (your display's the page adds: ringIn).
 */
import { COLOUR_MODELS } from "../../blocks/registry.ts";
import type { Choice } from "../../library/schema.ts";
import { encodingName, sameLook, withModel } from "../../science/colour.ts";
import { turn, type Encoding } from "../../science/encodings/index.ts";
import { hueForm, hueOf } from "../../science/hue.ts";
import type { Vec3, Xy } from "../../science/linear.ts";
import { defineDiagram } from "../define.ts";
import {
  backdropPeak,
  backdropSetting,
  brightestIn,
  greyIn,
  inPlay,
  marksOf,
  ON_HOVER,
  primariesName,
  RINGED,
  sameVolume,
  volumeOf,
  type Mark,
  type Together,
  type Volume,
} from "../output.ts";

/** A ring: what an encoding holds, up to the backdrop's brightness, its gamut's name, and RING_STEPS
 * chromaticities, sample i the direction from its white in which the purest colour it holds
 * (brightestIn) has hue (i + 0.5) · 360° / RING_STEPS (drawn so, mixed between the samples beside
 * each angle). */
export type Ring = { volume: Volume; name: string; ring: Xy[] };
export type Wheel = {
  /** The colour model hues are read in, and its encoding as a label: "OKLCh", "HSL on sRGB"; and the
   * encoding itself, every ring's hues read in it. */
  system: string;
  name: string;
  form: Encoding;
  /** How bright the rings go (volumeOf's peak): as the palette does in the output; null, as each
   * encoding does. */
  peak: number | null;
  /** A ring per encoding the view is in (one for those the same), innermost first: the input's, the
   * working one's, the output's. */
  rings: Together<Ring>[];
  /** The encoding the colours' light is in: the output. */
  output: Encoding;
  /** Each colour's hue as shown (null: a grey, no hue). */
  marks: (Mark & { hue: number | null })[];
};
/** Half a degree each. */
export const RING_STEPS = 720;

/** The models with a hue of their own. */
const HUES: Choice[] = COLOUR_MODELS.all
  .filter(({ opponent, channels }) => opponent !== undefined || channels.some(({ angle }) => angle))
  .map(({ id, name, definition, cite }) => ({ id, name, definition, cite }));

/** How an encoding reads the hue of light in `of`: of the same look there. */
const huesIn = (form: Encoding, of: Encoding) => {
  const there = sameLook(of, form);
  return (light: Vec3) => hueOf(form, there.goLight(light));
};

/** A hue's difference from another, the short way round: −180° to 180°. */
const offBy = (hue: number, from: number) => turn(hue - from + 180) - 180;

/**
 * The ring: the edge of the volume (the purest colour it holds each way from its white, brightestIn)
 * walked once, each colour at its hue as `hueAt` reads it: for each of the ring's hues, the direction
 * from white in which the edge has it. Directions every half sample first; then, between the two
 * whose hues a ring's hue lies between, regula falsi (Illinois) until the bracket stops shrinking.
 *
 * The edge's hue need not go one way all round: in OKLCh and ICtCp it goes back a little near blue,
 * so there some hues lie on the edge three times, and a ring giving each hue one of them would jump.
 * Each such stretch, from where the edge first reaches the hues it goes back over to where it last
 * leaves them, is spread over those hues evenly by direction: the ring stays the edge walked once,
 * its angles there off by up to how far the hue goes back. Straight lines from white don't keep a hue
 * (but in CIELUV): the circle through one colour would not give each angle its own.
 */
export const ringOf = (volume: Volume, hueAt: (light: Vec3) => number): Xy[] => {
  const [wx, wy] = volume.solids[0].primaries.white;
  // Any point that way: brightestIn goes as far from white as the volume does.
  const toward = (angle: number): Xy => [wx + 0.01 * Math.cos(angle), wy + 0.01 * Math.sin(angle)];
  const hueThere = (angle: number) => hueAt(brightestIn(toward(angle), volume, true));
  const n = 2 * RING_STEPS;
  const directionAt = (k: number) => (2 * Math.PI * k) / n;
  const hues = Array.from({ length: n }, (_, j) => hueThere(directionAt(j)));
  // The hue unwound along the edge over three turns, the way it goes round (`way`): one turn of the
  // middle is the ring, the others what comes before and after it.
  const unwound = [hues[0]];
  for (let k = 1; k <= 3 * n; k++) unwound.push(unwound[k - 1] + offBy(hues[k % n], hues[(k - 1) % n]));
  const way = Math.round((unwound[n] - unwound[0]) / 360);
  if (Math.abs(way) !== 1) throw new Error("The edge of the gamut does not go once round the hues' grey: its hues make no ring");
  const along = unwound.map((u) => way * u);
  // Where the edge settles a hue: at or past every hue before it, at or short of every one after.
  const [before, after] = [[...along], [...along]];
  for (let k = 1; k < along.length; k++) before[k] = Math.max(before[k - 1], along[k]);
  for (let k = along.length - 2; k >= 0; k--) after[k] = Math.min(after[k + 1], along[k]);
  const settled = (k: number) => before[k] === along[k] && after[k] === along[k];

  /** The direction between a and b (hues `from` and `to` there) where the edge has a hue. */
  const solve = (a: number, b: number, from: number, to: number, hue: number) => {
    let [fa, fb] = [offBy(from, hue), offBy(to, hue)];
    let kept = 0;
    while (fa !== 0 && fb !== 0) {
      const c = (a * fb - b * fa) / (fb - fa);
      if (!(c > a && c < b)) break;
      const fc = offBy(hueThere(c), hue);
      if (Math.sign(fc) === Math.sign(fb)) {
        [b, fb] = [c, fc];
        if (kept === -1) fa /= 2;
        kept = -1;
      } else {
        [a, fa] = [c, fc];
        if (kept === 1) fb /= 2;
        kept = 1;
      }
    }
    return Math.abs(fa) <= Math.abs(fb) ? a : b;
  };
  const hueOfPlace = (place: number) => turn(way * place);

  // The turn as pieces, from a direction it settles on: where the hue goes one way, between two
  // directions (`spread` false); where it goes back, from where it first reaches the hues it goes
  // back over to where it last leaves them, spread over them.
  type Piece = { a: number; b: number; from: number; to: number; spread: boolean };
  const pieces: Piece[] = [];
  let first = n;
  while (!settled(first)) if (++first === 2 * n) throw new Error("The edge of the gamut goes back over its hues all round: its hues make no ring");
  for (let k = first; k < first + n;) {
    if (settled(k + 1)) {
      pieces.push({ a: directionAt(k), b: directionAt(k + 1), from: along[k], to: along[k + 1], spread: false });
      k++;
      continue;
    }
    let end = k + 1;
    while (!settled(end)) end++;
    const inside = along.slice(k + 1, end);
    const [low, high] = [Math.min(...inside), Math.max(...inside)];
    const reached = solve(directionAt(k), directionAt(k + 1), hues[k % n], hues[(k + 1) % n], hueOfPlace(low));
    const left = solve(directionAt(end - 1), directionAt(end), hues[(end - 1) % n], hues[end % n], hueOfPlace(high));
    pieces.push(
      { a: directionAt(k), b: reached, from: along[k], to: low, spread: false },
      { a: reached, b: left, from: low, to: high, spread: true },
      { a: left, b: directionAt(end), from: high, to: along[end], spread: false },
    );
    k = end;
  }
  return Array.from({ length: RING_STEPS }, (_, i): Xy => {
    const hue = ((i + 0.5) * 360) / RING_STEPS;
    // The hue as a place on the turn; the piece it lies in.
    const place = pieces[0].from + turn(way * hue - pieces[0].from);
    let [lo, hi] = [0, pieces.length - 1];
    while (lo < hi) {
      const middle = Math.ceil((lo + hi) / 2);
      if (pieces[middle].from <= place) lo = middle;
      else hi = middle - 1;
    }
    const { a, b, from, to, spread } = pieces[lo];
    if (spread) return toward(a + ((b - a) * (place - from)) / (to - from));
    return toward(solve(a, b, hueOfPlace(from), hueOfPlace(to), hue));
  });
};

/** The ring of what an encoding holds, its hues read in `form`. */
export const ringIn = (volume: Volume, form: Encoding): Ring => ({
  volume,
  name: primariesName(volume.solids[0].primaries),
  ring: ringOf(volume, huesIn(form, volume.encoding)),
});

export default defineDiagram<Wheel>({
  id: "wheel",
  order: 10,
  name: { standard: "Hue wheel" },
  definition: "Each colour's hue, as an angle, inside a ring of every hue: how evenly the hues are spread. Lightness and chroma are left out.",
  legend: `Rings, from the inside out: one per encoding the view is in (the input, working and output ones, then your display's; one for those holding the same light), each hue at its angle as pure as that encoding holds it, as bright as the backdrop setting says. Dashed outline: ${RINGED}. ${ON_HOVER} All of it drawn as your display can show it.`,
  settings: [
    {
      id: "hues",
      name: { standard: "Hues read in" },
      note: "The colour model whose hue angle the wheel plots. Hues of one colour differ between models, so an even spread in one is uneven in another.",
      type: { is: "choice", options: HUES },
      unset: {
        label: "the palette's",
        means:
          "Hues are read in the colour model the palette came out in, or in its polar form where it has no hue of its own (RGB in HSL, CIELAB in CIELCh, OKLab in OKLCh).",
      },
    },
    backdropSetting,
  ],
  of: (from, { hues: model, backdrop }) => {
    const { working, shown } = from;
    const output = shown.encoding;
    const form = hueForm(typeof model === "string" ? withModel(working, model) : working);
    const hueAt = huesIn(form, output);
    const isGrey = greyIn(output);
    const peak = backdropPeak(backdrop, shown);
    return {
      system: String(form.colourModel),
      name: encodingName(form),
      form,
      peak,
      rings: inPlay(from, (e) => volumeOf(e, peak), sameVolume).map(({ roles, of }) => ({ roles, of: ringIn(of, form) })),
      output,
      marks: marksOf(shown).map((mark) => ({ ...mark, hue: isGrey(mark.xyz) ? null : hueAt(mark.xyz) })),
    };
  },
  cite: [{ source: "cie15", at: "CIELAB and CIELUV hue angles", secondHand: true }, { source: "bt2124" }],
});
