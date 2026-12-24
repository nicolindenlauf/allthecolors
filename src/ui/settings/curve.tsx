/**
 * A curve parameter's editor: its points on a square, joined as the formula reads them (monotone
 * cubic, science/curve.ts). Drag a point; press anywhere else on the square to add one there (and
 * drag it on); double-click a point, or press Delete on it, to take it out (the ends stay, at x = 0
 * and 1). The arrow keys move the focused point by 0.01 (Shift: 0.1). A drag is entered once it
 * ends. Right-click is the entry's: back to its default.
 */
import type { ControlProps } from "./control.ts";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { curveAt, isCurve, type Curve } from "../../science/curve.ts";

const SIZE = 160;
const PAD = 8;
const S = SIZE - 2 * PAD;
/** The closest a point comes to its neighbours, in x. */
const GAP = 0.01;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const round3 = (v: number) => Math.round(v * 1000) / 1000;
const onSquare = ([x, y]: [number, number], size = SIZE, pad = PAD): [number, number] => [pad + x * (size - 2 * pad), pad + (1 - y) * (size - 2 * pad)];

/** The curve as an SVG path, sampled finely enough to look smooth. */
const pathOf = (curve: Curve, size = SIZE, pad = PAD, steps = 96) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const [x, y] = onSquare([i / steps, clamp01(curveAt(curve, i / steps))], size, pad);
    return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join("");

const AREA = "fill-panel-2 stroke-line";
const LINE = "fill-none stroke-ink";

/** A curve, small: where a value is shown rather than edited. */
export const CurvePlot = ({ curve, size = 40 }: { curve: Curve; size?: number }) => (
  <svg className="inline-block align-middle" viewBox="0 0 40 40" width={size} height={size} role="img" aria-label={`A curve through ${curve.length} points`}>
    <rect x={2} y={2} width={36} height={36} className={AREA} />
    <path d={pathOf(curve, 40, 2, 40)} className={`${LINE} stroke-2`} />
  </svg>
);

/** Moves point i to (x, y): the ends keep their x, the others stay between their neighbours, GAP from
 * each, or where they are where their neighbours leave no such room (a curve as a file gives it). */
const moved = (curve: Curve, i: number, [x, y]: [number, number]): Curve => {
  const last = curve.length - 1;
  const [lo, hi] = i === 0 ? [0, 0] : i === last ? [1, 1] : [curve[i - 1][0] + GAP, curve[i + 1][0] - GAP];
  const at = lo <= hi ? round3(Math.min(Math.max(x, lo), hi)) : curve[i][0];
  return curve.map((p, k) => (k === i ? [at, round3(clamp01(y))] : p)) as Curve;
};

export const CurveEditor = ({ value, enter, label, size = SIZE }: { value: Curve; enter: (curve: Curve) => void; label: string; size?: number }) => {
  const svg = useRef<SVGSVGElement>(null);
  // The curve while a point is dragged: a ref so the drag's end enters it once, state to draw it.
  const drag = useRef<{ curve: Curve; point: number } | null>(null);
  const [draft, setDraft] = useState<Curve | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const points = draft ?? value;

  const pointOf = (e: PointerEvent): [number, number] => {
    const r = svg.current!.getBoundingClientRect();
    const [px, py] = [((e.clientX - r.left) / r.width) * SIZE, ((e.clientY - r.top) / r.height) * SIZE];
    return [clamp01((px - PAD) / S), clamp01(1 - (py - PAD) / S)];
  };
  const start = (e: PointerEvent, curve: Curve, point: number) => {
    try {
      svg.current!.setPointerCapture(e.pointerId);
    } catch {
      // A pointer the browser doesn't track (e.g. a synthetic one): the drag still follows it.
    }
    drag.current = { curve, point };
    setDraft(curve);
    setActive(point);
  };
  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const hit = (e.target as Element).closest("[data-point]");
    if (hit) return start(e, value, Number(hit.getAttribute("data-point")));
    // A new point where the press is, between the two around it.
    const [x, y] = pointOf(e);
    const i = value.findIndex((p) => p[0] > x);
    if (i <= 0 || x - value[i - 1][0] < GAP || value[i][0] - x < GAP) return;
    start(e, [...value.slice(0, i), [round3(x), round3(y)], ...value.slice(i)], i);
  };
  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const now = drag.current;
    if (now === null) return;
    now.curve = moved(now.curve, now.point, pointOf(e));
    setDraft(now.curve);
  };
  const finish = () => {
    const done = drag.current;
    drag.current = null;
    setDraft(null);
    if (done !== null && JSON.stringify(done.curve) !== JSON.stringify(value)) enter(done.curve);
  };
  const remove = (i: number) => {
    if (i === 0 || i === value.length - 1) return;
    enter(value.filter((_, k) => k !== i));
    setActive(null);
  };
  const onKeyDown = (e: KeyboardEvent, i: number) => {
    const step = e.shiftKey ? 0.1 : 0.01;
    const by: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (e.key in by) {
      e.preventDefault();
      enter(moved(value, i, [value[i][0] + by[e.key][0], value[i][1] + by[e.key][1]]));
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      remove(i);
    }
  };

  const last = points.length - 1;
  const shown = active !== null ? points[active] : undefined;
  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <svg
        ref={svg}
        className="cursor-crosshair touch-none select-none"
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        width={size}
        height={size}
        role="group"
        aria-label={`${label}: a curve. Drag a point, press elsewhere to add one, double-click or Delete to take one out, arrow keys to move one.`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finish}
        onPointerCancel={finish}
      >
        <rect className={AREA} x={PAD} y={PAD} width={S} height={S} />
        {[0.25, 0.5, 0.75].map((t) => (
          <g key={t} className="stroke-line stroke-[0.5]">
            <line x1={PAD + t * S} y1={PAD} x2={PAD + t * S} y2={PAD + S} />
            <line x1={PAD} y1={PAD + t * S} x2={PAD + S} y2={PAD + t * S} />
          </g>
        ))}
        <line className="stroke-muted [stroke-dasharray:3_3] stroke-[0.75]" x1={PAD} y1={PAD + S} x2={PAD + S} y2={PAD} />
        <path className={`${LINE} stroke-[1.75]`} d={pathOf(points)} />
        {points.map((p, i) => {
          const [cx, cy] = onSquare(p);
          return (
            <circle
              key={i}
              data-point={i}
              cx={cx}
              cy={cy}
              r={active === i ? 5.5 : 4.5}
              className={`cursor-grab fill-bg stroke-[1.75] focus:fill-in focus:outline-none ${i === 0 || i === last ? "stroke-ink" : "stroke-in"}`}
              tabIndex={0}
              aria-label={`point ${i + 1}: x ${p[0]}, y ${p[1]}`}
              onFocus={() => setActive(i)}
              onBlur={() => setActive((a) => (a === i && drag.current === null ? null : a))}
              onKeyDown={(e) => onKeyDown(e, i)}
              onDoubleClick={() => remove(i)}
            />
          );
        })}
      </svg>
      <small className="text-muted tabular-nums">{shown ? `x ${shown[0].toFixed(3)} → ${shown[1].toFixed(3)}` : `${points.length} points`}</small>
    </span>
  );
};

export const CurveControl = ({ label, value, enter }: ControlProps<"curve">) =>
  isCurve(value) ? <CurveEditor label={label} value={value} enter={enter} /> : <span className="text-muted">…</span>;
