// SPDX-License-Identifier: Apache-2.0
// Copyright Contributors to the ACES Project. Ported to TypeScript from aces-core, and changed where said below.

/**
 * ACES 2.0's output transform, both ways: a port, in doubles, of the Academy's reference CTL (aces-core
 * v2.0, commit 069b0bc: Lib.Academy.OutputTransform, Lib.Academy.Tonescale and Lib.Academy.Utilities,
 * and the clamp to [0, peak] of its outputs' main()), its names kept. Every number in it is given, by
 * the building block that uses it (blocks/tone-mapping/aces2.ts).
 *
 * Where it leaves the CTL, always at an edge:
 * - Hues stay below 360 and the tables wrap one entry further, as OpenColorIO's: in singles the CTL can
 *   give a hue of exactly 360, and then reads past its table (OCIO's issue #2220).
 * - The clamps send NaN to the lower limit, the CTL's to the upper.
 * - The hue table walks the corner hues there are. The CTL always walks 12, and reads unset ones where
 *   a reach and a limiting corner have the same hue (AP1 as limiting primaries).
 *
 * RGB is 1 at 100 cd/m² inside (the CTL's ref_luminance), hues are degrees from 0 up to below 360.
 */
import { diag, invert, mulMat, mulVec, rgbToXyz, type Chromaticities, type Mat3, type Vec3 } from "./linear.ts";

/** Every number of the transform, by the CTL's names for them (in its own order). */
export type Aces2Numbers = {
  /** What its input is in (AP0), and the gamut it is clamped to and compressed from (AP1). */
  input: Chromaticities;
  reach: Chromaticities;
  /** Its appearance model (Hellwig et al.'s JMh, as ACES has it): the primaries its cones are, its viewing
   * conditions (luminances in cd/m², the background's of the white's 100, the surround's c and Nc), its
   * response, x^exponent / (offset + x^exponent), undone up to `highest`, and how it makes the
   * achromatic response and the opponent axes of three of them, those scaled by `colourfulness`. */
  cam: {
    primaries: Chromaticities;
    refLuminance: number;
    adapting: number;
    background: number;
    surround: { c: number; Nc: number };
    response: { exponent: number; offset: number; scale: number; highest: number };
    opponent: Mat3;
    colourfulness: number;
  };
  tonescale: { n_r: number; g: number; c: number; c_d: number; w_g: number; t_1: number; r_hit_min: number; r_hit_max: number; forwardLimit: number };
  chroma: {
    compress: number;
    compressFact: number;
    expand: number;
    expandFact: number;
    expandLeast: number;
    expandThr: number;
    /** The hue-dependent scale of M: its cosines' and sines' weights for one, two and three times the
     * hue, and what is added; over it, a factor, a power and an offset of the peak. */
    norm: { cos: Vec3; sin: Vec3; plus: number; peak: Vec3 };
    toe: number;
  };
  gamut: {
    smoothCusps: number;
    smoothM: number;
    cuspMidBlend: number;
    focusGainBlend: number;
    /** The least distance from the peak's J that gain is worked out from. */
    focusGainLeast: number;
    focusDistance: number;
    focusDistanceScaling: number;
    compressionThreshold: number;
    /** The lower hull's gamma, and what the peak adds to it. */
    lowerHullGamma: readonly [number, number];
  };
  /** How finely its tables are made. */
  tables: {
    size: number;
    reachCuspTolerance: number;
    displayCuspTolerance: number;
    reachM: { step: number; most: number; tolerance: number };
    gamma: { most: number; step: number; accuracy: number; testPositions: readonly number[] };
  };
};

/** One part of the transform, and what undoes it. */
type Both = { go: (v: Vec3) => Vec3; back: (v: Vec3) => Vec3 };
export type Aces2 = {
  /** ACES2065-1 to the limiting gamut's linear RGB, 1 its peak: clamped to AP1, tonescale and chroma
   * compression. What is outside the gamut stays outside. */
  render: Both;
  /** That RGB into the gamut, 0 to 1. Its inverse estimates J above a threshold, as the CTL's does:
   * right to about 10⁻⁴ there, else to a double's precision. */
  compress: Both;
};

const HUE_LIMIT = 360;
const CORNERS = 6;

const lerp = (a: number, b: number, t: number) => a + t * (b - a);
/** NaN goes to the lower limit. */
const clamp = (x: number, lo: number, hi: number) => (x > lo ? (x < hi ? x : hi) : lo);
/** As the CTL defines it: sign(y) · |x|, the sign of 0 being 0. */
const copysign = (x: number, y: number) => (y > 0 ? Math.abs(x) : y < 0 ? -Math.abs(x) : 0);
const times = (s: number, v: Vec3): Vec3 => [s * v[0], s * v[1], s * v[2]];
/** Kept below 360: a tiny negative hue would round to it. */
const wrapTo360 = (hue: number) => {
  const h = ((hue % HUE_LIMIT) + HUE_LIMIT) % HUE_LIMIT;
  return h < HUE_LIMIT ? h : 0;
};

export const createAces2 = (
  { input: AP0, reach: AP1, cam, tonescale: tone, chroma, gamut, tables }: Aces2Numbers,
  { peakLuminance, limiting }: { peakLuminance: number; limiting: Chromaticities },
): Aces2 => {
  // ─────────────────────────────────────────────────────────────── the appearance model

  const { refLuminance, response } = cam;
  const cz = cam.surround.c * (1.48 + Math.sqrt(cam.background / refLuminance));
  const k4 = (1 / (5 * cam.adapting + 1)) ** 4;
  const F_L = 0.2 * k4 * (5 * cam.adapting) + 0.1 * (1 - k4) ** 2 * (5 * cam.adapting) ** (1 / 3);
  const F_L_n = F_L / refLuminance;

  /** post_adaptation_cone_response_compression, forward and inverse, mirrored around 0. */
  const compressResponse = (Rc: number) => {
    const p = Math.abs(Rc) ** response.exponent;
    return copysign(p / (response.offset + p), Rc);
  };
  const expandResponse = (Ra: number) => {
    const a = Math.min(Math.abs(Ra), response.highest);
    return copysign(((response.offset * a) / (1 - a)) ** (1 / response.exponent), Ra);
  };
  const A_w_J = compressResponse(F_L);

  const achromaticToJ = (A: number) => 100 * A ** cz;
  const jToAchromatic = (J: number) => (J / 100) ** (1 / cz);
  /** Between J and the luminance of a grey, 100 the reference white's. */
  const jToY = (J: number) => expandResponse(A_w_J * jToAchromatic(Math.abs(J))) / F_L_n;
  const yToJ = (Y: number) => copysign(achromaticToJ(compressResponse(Math.abs(Y) * F_L_n) / A_w_J), Y);

  /** RGB in some primaries, adapted to their white, to the model's J, M and hue, and back
   * (init_JMhParams). */
  type Model = { toAab: (rgb: Vec3) => Vec3; toJMh: (rgb: Vec3) => Vec3; toRgb: (JMh: Vec3) => Vec3 };
  const modelIn = (primaries: Chromaticities): Model => {
    const toCones = mulMat(invert(rgbToXyz(cam.primaries)), rgbToXyz(primaries));
    const white = mulVec(toCones, [refLuminance, refLuminance, refLuminance]);
    const Yw = refLuminance;
    const toResponses = mulMat(diag(white.map((c) => ((F_L_n * Yw) / c) * refLuminance) as Vec3), toCones);
    const fromResponses = invert(toResponses);
    const [achromatic, a, b] = cam.opponent;
    const Aw = achromatic.reduce((sum, weight) => sum + weight, 0) * compressResponse(F_L_n * Yw) * response.scale;
    const s = cam.colourfulness * cam.surround.Nc * response.scale;
    const toAabMatrix: Mat3 = [times(response.scale / Aw, achromatic), times(s, a), times(s, b)];
    const fromAab = invert(toAabMatrix);
    const toAab = (rgb: Vec3) => mulVec(toAabMatrix, mulVec(toResponses, rgb).map(compressResponse) as Vec3);
    return {
      toAab,
      toJMh: (rgb) => {
        const [A, a, b] = toAab(rgb);
        if (A <= 0) return [0, 0, 0];
        return [achromaticToJ(A), Math.sqrt(a * a + b * b), wrapTo360((Math.atan2(b, a) * 180) / Math.PI)];
      },
      toRgb: ([J, M, h]) => {
        const hr = (h * Math.PI) / 180;
        return mulVec(fromResponses, mulVec(fromAab, [jToAchromatic(J), M * Math.cos(hr), M * Math.sin(hr)]).map(expandResponse) as Vec3);
      },
    };
  };
  const [input, reach, limit] = [AP0, AP1, limiting].map(modelIn);

  // ─────────────────────────────────────────────────────────────── the tonescale (init_TSParams)

  const { n_r, g, t_1 } = tone;
  const logPeak = Math.log10(peakLuminance / n_r);
  const r_hit = tone.r_hit_min + (tone.r_hit_max - tone.r_hit_min) * (Math.log(peakLuminance / n_r) / Math.log(10000 / 100));
  const m_0 = peakLuminance / n_r;
  const m_1 = 0.5 * (m_0 + Math.sqrt(m_0 * (m_0 + 4 * t_1)));
  const m = m_1 / (r_hit / m_1 / (r_hit / m_1 + 1)) ** g;
  const c_t = (tone.c_d / n_r) * (1 + Math.log2(peakLuminance / 100) * tone.w_g);
  const g_ip = 0.5 * (c_t + Math.sqrt(c_t * (c_t + 4 * t_1)));
  const g_ipp2 = -(m_1 * (g_ip / m) ** (1 / g)) / ((g_ip / m) ** (1 / g) - 1);
  const w_2 = tone.c / g_ipp2;
  const s_2 = w_2 * m_1;
  const u_2 = (r_hit / m_1 / (r_hit / m_1 + w_2)) ** g;
  const m_2 = m_1 / u_2;
  const forwardLimit = tone.forwardLimit * r_hit;
  /** Scene linear to cd/m²; and luminance over 100 cd/m² back to it. */
  const tonescaleFwd = (x: number) => {
    const f = m_2 * (Math.max(0, x) / (x + s_2)) ** g;
    return Math.max(0, (f * f) / (f + t_1)) * n_r;
  };
  const tonescaleInv = (Y: number) => {
    const Z = Math.max(0, Math.min(peakLuminance / (u_2 * n_r), Y));
    const h = (Z + Math.sqrt(Z * (4 * t_1 + Z))) / 2;
    return s_2 / ((m_2 / h) ** (1 / g) - 1);
  };

  const limitJMax = yToJ(peakLuminance);
  const midJ = yToJ(c_t * refLuminance);

  // ─────────────────────────────────────────────────────────────── tables by hue

  const { size } = tables;
  /** Entries 1 to `size` are the hues', the ones before and after wrap them: two after, as OCIO has it. */
  const wrapped = (fill: (table: Float64Array) => void) => {
    const table = new Float64Array(size + 3);
    fill(table);
    table[0] = table[size];
    table[size + 1] = table[1];
    table[size + 2] = table[2];
    return table;
  };

  /** M of the reach gamut's edge at the peak's J, by whole degrees (make_reach_m_table). */
  const reachM = wrapped((table) => {
    const outside = (M: number, hue: number) => reach.toRgb([limitJMax, M, hue]).some((c) => c < 0);
    for (let i = 0; i < size; i++) {
      const hue = (i * HUE_LIMIT) / size;
      let low = 0;
      let high = tables.reachM.step;
      while (high < tables.reachM.most && !outside(high, hue)) {
        low = high;
        high += tables.reachM.step;
      }
      while (high - low > tables.reachM.tolerance) {
        const middle = (high + low) / 2;
        if (outside(middle, hue)) high = middle;
        else low = middle;
      }
      table[i + 1] = high;
    }
  });
  const reachMAt = (h: number) => {
    const base = Math.trunc(h);
    return lerp(reachM[base + 1], reachM[base + 2], h - base);
  };

  // ─────────────────────────────────────────────────────────────── chroma compression

  const modelGammaInv = 1 / cz;
  const sat = Math.max(chroma.expandLeast, chroma.expand - chroma.expand * chroma.expandFact * logPeak);
  const satThr = chroma.expandThr / peakLuminance;
  const compr = chroma.compress + chroma.compress * chroma.compressFact * logPeak;
  const normOfPeak = (chroma.norm.peak[0] * peakLuminance) ** chroma.norm.peak[1] + chroma.norm.peak[2];
  /** chroma_compress_norm: about the M of the rendering space's cusp at a hue. */
  const normAt = (h: number) => {
    const hr = (h / 180) * Math.PI;
    const { cos, sin, plus } = chroma.norm;
    return (cos.reduce((sum, w, i) => sum + w * Math.cos((i + 1) * hr) + sin[i] * Math.sin((i + 1) * hr), 0) + plus) * normOfPeak;
  };
  /** x between 0 and a limit remapped, k1 and k2 the size and the shape of the toe. */
  const toe = (x: number, most: number, k1In: number, k2In: number, inverse: boolean) => {
    if (x > most) return x;
    const k2 = Math.max(k2In, chroma.toe);
    const k1 = Math.sqrt(k1In * k1In + k2 * k2);
    const k3 = (most + k1) / (most + k2);
    if (inverse) return (x * x + k1 * x) / (k3 * (x + k2));
    const b = k3 * x - k1;
    return 0.5 * (b + Math.sqrt(b * b + 4 * k2 * k3 * x));
  };
  const chromaAt = (tonemappedJ: number, h: number) => {
    const nJ = tonemappedJ / limitJMax;
    const norm = normAt(h);
    return { nJ, snJ: Math.max(0, 1 - nJ), norm, most: (nJ ** modelGammaInv * reachMAt(h)) / norm };
  };

  /** tonemap_and_compress: J through the tonescale, M with it, low M expanded, then compressed. */
  const tonemap = ([J, M, h]: Vec3): Vec3 => {
    const mapped = yToJ(tonescaleFwd(jToY(J) / refLuminance));
    if (M === 0) return [mapped, 0, h];
    const { nJ, snJ, norm, most } = chromaAt(mapped, h);
    let Mc = (M * (mapped / J) ** modelGammaInv) / norm;
    Mc = most - toe(most - Mc, most - chroma.toe, snJ * sat, Math.sqrt(nJ * nJ + satThr), false);
    return [mapped, toe(Mc, most, nJ * compr, snJ, false) * norm, h];
  };
  const tonemapInverse = ([mapped, Mc, h]: Vec3): Vec3 => {
    const J = yToJ(tonescaleInv(jToY(mapped) / refLuminance) * refLuminance);
    if (Mc === 0) return [J, 0, h];
    const { nJ, snJ, norm, most } = chromaAt(mapped, h);
    let M = toe(Mc / norm, most, nJ * compr, snJ, true);
    M = most - toe(most - M, most - chroma.toe, snJ * sat, Math.sqrt(nJ * nJ + satThr), true);
    return [J, M * norm * (mapped / J) ** -modelGammaInv, h];
  };

  // ─────────────────────────────────────────────────────────────── gamut compression

  const focusDist = gamut.focusDistance + gamut.focusDistance * gamut.focusDistanceScaling * logPeak;
  const lowerHullGammaInv = 1 / (gamut.lowerHullGamma[0] + gamut.lowerHullGamma[1] * logPeak);
  const focusJOf = (cuspJ: number) => lerp(cuspJ, midJ, Math.min(1, gamut.cuspMidBlend - cuspJ / limitJMax));
  const thresholdOf = (cuspJ: number) => lerp(cuspJ, limitJMax, gamut.focusGainBlend);

  /** The slope of the line a colour is compressed along, by where it crosses the J axis. */
  const slopeAt = (J: number, focusJ: number, slopeGain: number) => ((J < focusJ ? J : limitJMax - J) * (J - focusJ)) / (focusJ * slopeGain);
  /** Where the line through J and M aimed at the focus crosses the J axis. */
  const solveJIntersect = (J: number, M: number, focusJ: number, slopeGain: number) => {
    const scaled = M / slopeGain;
    const a = scaled / focusJ;
    if (J < focusJ) {
      const b = 1 - scaled;
      return (2 * J) / (b + Math.sqrt(b * b + 4 * a * J));
    }
    const b = -(1 + scaled + limitJMax * a);
    const c = limitJMax * scaled + J;
    return (-2 * c) / (b - Math.sqrt(b * b - 4 * a * c));
  };
  /** About where that line meets a hull J = Jmax · (M / Mmax)^(1 / gamma). */
  const estimateM = (J: number, slope: number, gammaInv: number, Jmax: number, Mmax: number, reference: number) =>
    (reference * (J / reference) ** gammaInv * Mmax) / (Jmax - slope * Mmax);
  /** The smooth minimum of the lower hull and the upper one, which is upside down: 0 at the peak's J. */
  const findBoundaryM = (cuspJ: number, cuspM: number, gammaTopInv: number, J: number, slope: number, Jcusp: number) => {
    const lower = estimateM(J, slope, lowerHullGammaInv, cuspJ, cuspM, Jcusp);
    const upper = estimateM(limitJMax - J, -slope, gammaTopInv, limitJMax - cuspJ, cuspM, limitJMax - Jcusp);
    const smooth = gamut.smoothCusps * cuspM;
    const h = Math.max(smooth - Math.abs(lower - upper), 0) / smooth;
    return Math.min(lower, upper) - (h * h * h * smooth) / 6;
  };
  const focusGainAt = (J: number, threshold: number) => {
    const gain = limitJMax * focusDist;
    if (J <= threshold) return gain;
    return gain * (Math.log10((limitJMax - threshold) / Math.max(gamut.focusGainLeast, limitJMax - J)) ** 2 + 1);
  };
  /** M past a threshold brought from the reach gamut's edge to the display's. */
  const remapM = (M: number, boundary: number, reachBoundary: number, inverse: boolean) => {
    const proportion = Math.max(boundary / reachBoundary, gamut.compressionThreshold);
    const threshold = proportion * boundary;
    if (M <= threshold || proportion >= 1) return M;
    const [inside, room] = [boundary - threshold, reachBoundary - threshold];
    const scale = room / (room / inside - 1);
    const nd = (M - threshold) / scale;
    if (!inverse) return threshold + (scale * nd) / (1 + nd);
    return threshold + (nd >= 1 ? scale : scale * -(nd / (nd - 1)));
  };

  /** The corners of an RGB cube, red to magenta in the order of their hues (generate_unit_cube_cusp_corners). */
  const corner = (i: number): Vec3 => [(i + 1) % CORNERS < 3 ? 1 : 0, (i + 5) % CORNERS < 3 ? 1 : 0, (i + 3) % CORNERS < 3 ? 1 : 0];
  /** Six corners turned so that the lowest hue comes first, at 1, and the ends repeated, a turn away. */
  type Corner = { rgb: Vec3; JMh: Vec3 };
  const cycled = (corners: Corner[]): Corner[] => {
    const first = corners.reduce((lowest, { JMh }, i) => (JMh[2] < corners[lowest].JMh[2] ? i : lowest), 0);
    const turned = corners.map((_, i) => corners[(i + first) % CORNERS]);
    const away = ({ rgb, JMh: [J, M, h] }: Corner, by: number): Corner => ({ rgb, JMh: [J, M, h + by] });
    return [away(turned[CORNERS - 1], -HUE_LIMIT), ...turned, away(turned[0], HUE_LIMIT)];
  };
  const six = Array.from({ length: CORNERS }, (_, i) => corner(i));
  const limitCorners = cycled(six.map((unit) => times(peakLuminance / refLuminance, unit)).map((rgb) => ({ rgb, JMh: limit.toJMh(rgb) })));
  /** The reach gamut's corners, as bright as reach the peak's J: searched for on A. */
  const reachCorners = cycled(
    six.map((unit) => {
      const most = jToAchromatic(limitJMax);
      let [lower, upper] = [0, forwardLimit];
      while (upper - lower > tables.reachCuspTolerance) {
        const middle = (lower + upper) / 2;
        if (reach.toAab(times(middle, unit))[0] < most) lower = middle;
        else upper = middle;
      }
      const rgb = times(upper, unit);
      return { rgb, JMh: reach.toJMh(rgb) };
    }),
  );

  /** The hues of the cusp table: about a degree apart, every corner's among them (build_hue_table). */
  const hues = (() => {
    const table = new Float64Array(size + 3);
    const sorted = [...new Set([...reachCorners.slice(1, -1), ...limitCorners.slice(1, -1)].map(({ JMh }) => JMh[2]))].sort((a, b) => a - b);
    const counts: number[] = [];
    let last = -1;
    let least = sorted[0] === 0 ? 0 : 1;
    sorted.forEach((hue, i) => {
      let nominal = Math.min(Math.max(Math.floor((hue * size) / HUE_LIMIT + 0.5), least), size - 1);
      if (last === nominal) {
        // Two hues at one entry: the one before moves down where there is room, else this one up.
        if (i > 1 && counts[i - 2] !== counts[i - 1] - 1) counts[i - 1] -= 1;
        else nominal += 1;
      }
      counts[i] = Math.min(nominal, size - 1);
      last = least = nominal;
    });
    const ends = [0, ...sorted, HUE_LIMIT];
    const places = [0, ...counts, size];
    for (let i = 1; i < ends.length; i++) {
      const between = places[i] - places[i - 1];
      for (let j = 0; j < between; j++) table[places[i - 1] + 1 + j] = ends[i - 1] + (j * (ends[i] - ends[i - 1])) / between;
    }
    table[0] = table[size] - HUE_LIMIT;
    table[size + 1] = table[1] + HUE_LIMIT;
    table[size + 2] = table[2] + HUE_LIMIT;
    return table;
  })();
  /** The display gamut's cusp at a hue: along the cube's edge between the corners around it. */
  const displayCusp = (hue: number): Vec3 => {
    const above = Math.max(
      1,
      limitCorners.findIndex(({ JMh }, i) => i > 0 && JMh[2] > hue),
    );
    const [low, high] = [limitCorners[above - 1], limitCorners[above]];
    if (low.JMh[2] === hue) return low.JMh;
    const at = (t: number) => limit.toJMh([0, 1, 2].map((c) => lerp(low.rgb[c], high.rgb[c], t)) as Vec3);
    let [lower, upper] = [0, 1];
    while (upper - lower > tables.displayCuspTolerance) {
      const middle = (lower + upper) / 2;
      const h = at(middle)[2];
      // Against the corners' hues first: an edge may cross the turn from 360 to 0.
      if (h < low.JMh[2]) upper = middle;
      else if (h >= high.JMh[2]) lower = middle;
      else if (h > hue) upper = middle;
      else lower = middle;
    }
    return at((lower + upper) / 2);
  };
  const cusps = Array.from({ length: size }, (_, i) => displayCusp(hues[i + 1]));
  const cuspJ = wrapped((table) => cusps.forEach(([J], i) => (table[i + 1] = J)));
  const cuspM = wrapped((table) => cusps.forEach(([, M], i) => (table[i + 1] = M * (1 + gamut.smoothM * gamut.smoothCusps))));

  /** 1 over the least gamma whose upper hull keeps five points outside the display's gamut, by hue
   * (make_upper_hull_gamma_table). */
  const upperHullGammaInv = wrapped((table) => {
    const top = peakLuminance / refLuminance;
    for (let i = 1; i <= size; i++) {
      const [J, M, hue] = [cuspJ[i], cuspM[i], hues[i]];
      const focusJ = focusJOf(J);
      const tests = tables.gamma.testPositions.map((position) => {
        const testJ = lerp(J, limitJMax, position);
        const slopeGain = focusGainAt(testJ, thresholdOf(J));
        const source = solveJIntersect(testJ, M, focusJ, slopeGain);
        return { source, slope: slopeAt(source, focusJ, slopeGain), cusp: solveJIntersect(J, M, focusJ, slopeGain) };
      });
      const fits = (gammaInv: number) =>
        tests.every(({ source, slope, cusp }) => {
          const boundary = findBoundaryM(J, M, gammaInv, source, slope, cusp);
          return limit.toRgb([source + slope * boundary, boundary, hue]).some((c) => c > top);
        });
      let low = 0;
      let high = tables.gamma.step;
      while (high < tables.gamma.most && !fits(1 / high)) {
        low = high;
        high += tables.gamma.step;
      }
      while (high - low > tables.gamma.accuracy) {
        const middle = (high + low) / 2;
        if (fits(1 / middle)) high = middle;
        else low = middle;
      }
      table[i] = 1 / high;
    }
  });

  /** The entry of the hue table at or above a hue, the one before it below: searched for by halves. */
  const entryAbove = (h: number) => {
    let [low, high] = [0, size + 1];
    while (low + 1 < high) {
      const middle = (low + high) >> 1;
      if (h > hues[middle]) low = middle;
      else high = middle;
    }
    return high;
  };

  /** (J, M) along the line to the focus, M remapped (compress_gamut). `Jx`: the J the focus's gain is of. */
  const compressAlong = ([J, M, h]: Vec3, Jx: number, inverse: boolean): Vec3 => {
    const i = entryAbove(h);
    const t = (h - hues[i - 1]) / (hues[i] - hues[i - 1]);
    const [Jc, Mc] = [lerp(cuspJ[i - 1], cuspJ[i], t), lerp(cuspM[i - 1], cuspM[i], t)];
    // The CTL's weight here is the distance itself, not over the entries' (as OCIO's is).
    const gammaTopInv = lerp(upperHullGammaInv[i - 1], upperHullGammaInv[i], h - hues[i - 1]);
    const focusJ = focusJOf(Jc);
    const slopeGain = focusGainAt(Jx, thresholdOf(Jc));
    const source = solveJIntersect(J, M, focusJ, slopeGain);
    const slope = slopeAt(source, focusJ, slopeGain);
    const boundary = findBoundaryM(Jc, Mc, gammaTopInv, source, slope, solveJIntersect(Jc, Mc, focusJ, slopeGain));
    if (boundary <= 0) return [J, 0, h];
    const reachBoundary = estimateM(source, slope, modelGammaInv, limitJMax, reachMAt(h), limitJMax);
    const remapped = remapM(M, boundary, reachBoundary, inverse);
    return [source + remapped * slope, remapped, h];
  };
  const compressGamut = (JMh: Vec3, inverse: boolean): Vec3 => {
    const [J, M, h] = JMh;
    if (J <= 0) return [0, 0, h];
    if (M < 0 || J > limitJMax) return [J, 0, h];
    if (!inverse) return compressAlong(JMh, J, false);
    // The gain is of the J before compression: above the threshold estimated, by undoing it once.
    const i = entryAbove(h);
    const Jc = lerp(cuspJ[i - 1], cuspJ[i], (h - hues[i - 1]) / (hues[i] - hues[i - 1]));
    return compressAlong(JMh, J > thresholdOf(Jc) ? compressAlong(JMh, J, true)[0] : J, true);
  };

  // ─────────────────────────────────────────────────────────────── the transform

  const toAp1 = mulMat(invert(rgbToXyz(AP1)), rgbToXyz(AP0));
  const fromAp1 = invert(toAp1);
  const peak = peakLuminance / refLuminance;
  const toCube = (rgb: Vec3) => rgb.map((c) => clamp(c / peak, 0, 1)) as Vec3;
  return {
    render: {
      go: (aces) => {
        const clamped = mulVec(fromAp1, mulVec(toAp1, aces).map((c) => clamp(c, 0, forwardLimit)) as Vec3);
        return times(1 / peak, limit.toRgb(tonemap(input.toJMh(clamped))));
      },
      back: (rgb) => input.toRgb(tonemapInverse(limit.toJMh(times(peak, rgb)))),
    },
    compress: {
      go: (rgb) => toCube(limit.toRgb(compressGamut(limit.toJMh(times(peak, rgb)), false))),
      back: (rgb) => times(1 / peak, limit.toRgb(compressGamut(limit.toJMh(times(peak, rgb.map((c) => clamp(c, 0, 1)) as Vec3)), true))),
    },
  };
};
