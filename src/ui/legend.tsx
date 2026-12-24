/**
 * A diagram's legend: what is under the pointer, said beside it and standing out, nothing named until
 * then. Every diagram gives what it draws as items (each encoding's gamut, each colour, its white), and
 * all of them are found, drawn out and named here, in the same words.
 */
import { useState } from "react";
import type { Mark } from "../diagrams/output.ts";
import type { Xy } from "../science/linear.ts";
import { isNoticeable } from "../science/pipeline.ts";
import { Tip } from "./tip.tsx";

/** Where an item is drawn (the diagram's units): a dot, lines, or a ring. */
type Shape = { at: Xy; r: number } | { lines: readonly (readonly Xy[])[] } | { centre: Xy; inner: number; outer: number };
/** Something a diagram draws: its name, and what is to say of it. */
export type Item = { name: string; what: string; shape: Shape };

/** A colour's item: its n, where the diagram has it, how far it was moved. */
export const markItem = (n: number, { moved }: Mark, where: string, at: Xy, r: number): Item => ({
  name: `colour n = ${n}`,
  what: `${where}; moved by ΔE ITP ${moved.toFixed(1)}${isNoticeable(moved) ? ", by gamut mapping or the output's values" : ", not noticeably"}`,
  shape: { at, r },
});

/** How near the pointer has to be, in pixels: to a line, to a dot's edge; and how much farther than the
 * nearest line others still count as under it, too: lines on one another are named together. */
const [NEAR, AROUND, TOGETHER] = [7, 2, 1.5];
/** The most items named at once. */
const MOST = 6;

const toSegment = ([x, y]: Xy, [ax, ay]: Xy, [bx, by]: Xy) => {
  const [dx, dy] = [bx - ax, by - ay];
  const long = dx * dx + dy * dy;
  const t = long === 0 ? 0 : Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / long));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};

/** The items at a place, `pixel` units a pixel: dots before what they lie on. */
const under = (items: readonly Item[], p: Xy, pixel: number): Item[] => {
  const dots = items.filter(({ shape }) => "at" in shape && Math.hypot(p[0] - shape.at[0], p[1] - shape.at[1]) <= shape.r + AROUND * pixel);
  if (dots.length > 0) return dots;
  const away = items.map(({ shape }) => {
    if ("lines" in shape) return Math.min(...shape.lines.flatMap((line) => line.slice(1).map((to, i) => toSegment(p, line[i], to))));
    if (!("centre" in shape)) return Infinity;
    const r = Math.hypot(p[0] - shape.centre[0], p[1] - shape.centre[1]);
    return Math.max(shape.inner - r, r - shape.outer, 0);
  });
  const nearest = Math.min(...away);
  return nearest > NEAR * pixel ? [] : items.filter((_, i) => away[i] <= nearest + TOGETHER * pixel);
};

/** An item drawn out: its own shape in ink, over a halo of the panel's, as wide on the page whatever the
 * diagram's scale. */
const Outline = ({ shape }: { shape: Shape }) => {
  const drawn = (className: string) => {
    if ("at" in shape) return <circle cx={shape.at[0]} cy={shape.at[1]} r={shape.r + 2} className={className} />;
    if ("lines" in shape) {
      const path = shape.lines.map((line) => `M${line.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`);
      return <path d={path.join("")} className={className} />;
    }
    return [shape.inner, shape.outer].map((r) => <circle key={r} cx={shape.centre[0]} cy={shape.centre[1]} r={r} className={className} />);
  };
  return (
    <g className="fill-none [stroke-linejoin:round] *:[vector-effect:non-scaling-stroke]">
      {drawn("stroke-panel stroke-[4]")}
      {drawn("stroke-ink stroke-2")}
    </g>
  );
};

/** The layer over a diagram that finds what is under the pointer; only it is drawn anew as the pointer
 * moves. `items`: worked out once there is a pointer. Nothing while a button is down: a drag turns the
 * volume. `cut`: what stands out ends at the diagram's edges, as its drawing does. */
export const Legend = ({ width, height, items, cut = false }: { width: number; height: number; items: () => readonly Item[]; cut?: boolean }) => {
  const [pointer, setPointer] = useState<{ at: Xy; pixel: number; page: Xy } | null>(null);
  const found = pointer === null ? [] : under(items(), pointer.at, pointer.pixel);
  return (
    <span
      className="absolute inset-0"
      // A cell's raw value would show over it.
      aria-description=""
      onPointerMove={(e) => {
        if (e.buttons !== 0) return setPointer(null);
        const box = e.currentTarget.getBoundingClientRect();
        const pixel = width / box.width;
        setPointer({ at: [(e.clientX - box.left) * pixel, (e.clientY - box.top) * pixel], pixel, page: [e.clientX, e.clientY] });
      }}
      onPointerDown={() => setPointer(null)}
      onPointerLeave={() => setPointer(null)}
    >
      {pointer !== null && found.length > 0 && (
        <>
          <svg viewBox={`0 0 ${width} ${height}`} className={`pointer-events-none absolute inset-0 size-full ${cut ? "" : "overflow-visible"}`} aria-hidden>
            {found.map(({ shape }, i) => (
              <Outline key={i} shape={shape} />
            ))}
          </svg>
          <Tip at={pointer.page}>
            {found.slice(0, MOST).map(({ name, what }, i) => (
              <span key={i} className="flex flex-col">
                <b>{name}</b>
                <small className="text-muted">{what}</small>
              </span>
            ))}
            {found.length > MOST && <small className="text-muted">and {found.length - MOST} more</small>}
          </Tip>
        </>
      )}
    </span>
  );
};
