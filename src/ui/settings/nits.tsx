/**
 * A luminance's slider, logarithmic: each decade of cd/m² as wide as the next, so 0.1, 100 and
 * 10000 are each where they can be set, with ticks at the decades and at 203 (HDR reference white).
 * Where the range starts at 0 (a black), the slider's far left is 0. The number above it is typed
 * as before.
 */
import { useId } from "react";
import { logScale, POSITIONS } from "./log-scale.ts";

const TICKS = [0.0001, 0.001, 0.01, 0.1, 1, 10, 100, 203, 1000, 10000];
const SUPERSCRIPT = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const tickLabel = (v: number) => (v >= 1000 ? `${v / 1000}k` : v < 0.1 ? `10⁻${SUPERSCRIPT[Math.round(-Math.log10(v))]}` : String(v));
/** The closest two labels come, as a share of the slider. */
const LABEL_GAP = 0.13;

export const NitsSlider = ({
  label,
  value,
  min,
  max,
  step,
  enter,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  enter: (value: number) => void;
}) => {
  const list = useId();
  const { low, positionOf, valueOf } = logScale(min, max, step);
  const ticks = TICKS.filter((t) => t >= low && t <= max);
  // Every tick is marked; labelled are 203 first, then the ends, then decades where there's room.
  const labelled: number[] = [];
  for (const t of [203, ticks[ticks.length - 1], ticks[0], ...ticks]) {
    // (Where the range starts at 0, the far left is 0, and labelled so.)
    if (!ticks.includes(t) || labelled.includes(t)) continue;
    if (labelled.every((u) => Math.abs(positionOf(t) - positionOf(u)) >= LABEL_GAP * POSITIONS)) labelled.push(t);
  }
  return (
    <span className="relative inline-block w-full pb-3">
      <input
        type="range"
        className="m-0 w-full"
        aria-label={`${label} slider (logarithmic)`}
        aria-valuetext={`${value} cd/m²`}
        min={0}
        max={POSITIONS}
        step={1}
        list={list}
        value={positionOf(value)}
        onChange={(e) => enter(valueOf(e.target.valueAsNumber))}
      />
      <datalist id={list}>
        {ticks.map((t) => (
          <option key={t} value={positionOf(t)} />
        ))}
      </datalist>
      {/* Inset by half the thumb (Chromium's is 16 px wide). */}
      <span className="pointer-events-none absolute inset-x-2 bottom-0 h-2.75 text-[9px]/[11px] text-muted" aria-hidden>
        {labelled.map((t) => (
          <span
            key={t}
            className={`absolute -translate-x-1/2 whitespace-nowrap ${t === 203 ? "font-semibold text-ink" : ""}`}
            style={{ left: `${(100 * positionOf(t)) / POSITIONS}%` }}
          >
            {min === 0 && t <= low ? "0" : tickLabel(t)}
          </span>
        ))}
      </span>
    </span>
  );
};
