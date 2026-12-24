/** A logarithmic slider's mapping (nits.tsx). */

/** A slider's positions: 0 to this. */
export const POSITIONS = 1000;

/** Rounds to 3 significant digits, then to the entry's step. */
const nice = (v: number, step: number | undefined) => {
  const digits = Math.max(0, 2 - Math.floor(Math.log10(v)));
  const r = +v.toFixed(Math.min(digits, 10));
  return step ? +(Math.round(r / step) * step).toFixed(10) : r;
};

/** A logarithmic slider's mapping, positions 0–1000 to values from min to max. Its low end is the
 * range's start, or (where that is 0) the step, or a millionth of the top; where the range starts
 * at 0, position 0 is 0. */
export const logScale = (min: number, max: number, step?: number) => {
  const low = min > 0 ? min : step && step > 0 ? step : max / 1e6;
  const span = Math.log(max / low);
  return {
    low,
    positionOf: (v: number) => (v <= low ? 0 : Math.min(POSITIONS, Math.round((POSITIONS * Math.log(v / low)) / span))),
    valueOf: (p: number) => (p === 0 && min === 0 ? 0 : Math.min(max, Math.max(min, nice(low * Math.exp((span * p) / POSITIONS), step)))),
  };
};
