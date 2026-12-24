/**
 * What every diagram is drawn with (diagrams/: each draw.tsx): a canvas for the colours, HDR
 * where colours are drawn in HDR canvases (Rec. 2100 PQ, float16), else Display P3 as CSS colours
 * reach, under an SVG for lines, scales and each colour's outline, under its legend (what is hovered:
 * legend.tsx). Colours are drawn from
 * the output encoding through your display conversion (display.tsx drawerFor), as every colour on the
 * page is, so an sRGB display draws a diagram in sRGB.
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Numbers } from "../science/chain/chain.ts";
import type { Encoding } from "../science/encodings/index.ts";
import type { Vec3 } from "../science/linear.ts";
import type { Drawn } from "../science/pipeline.ts";
import { cssOf, drawerFor, type YourDisplay } from "./display.tsx";
import { contextOf, HDR_CANVASES } from "./hdr.tsx";
import { Legend, type Item } from "./legend.tsx";
import { Calculating } from "./value.tsx";

/** A diagram's drawing: its value (what its block calculated), as `screen` shows it, at `scale` or as
 * wide as its place. */
export type Drawing<View> = (props: { value: View; screen: YourDisplay; scale?: number; compact?: boolean }) => ReactNode;

export const f1 = (v: number) => +v.toFixed(1);

// ─────────────────────────────────────────────────────────────── colour on the canvas

/** How light in a diagram's encoding (the view's output) is drawn on your display; nothing where it
 * can't be. */
export const drawIn = (from: Encoding, screen: YourDisplay): ((light: Vec3) => Drawn | null) => {
  const { draw } = drawerFor(from, screen);
  return draw ?? (() => null);
};

/** Light as a fill both kinds of canvas take: what the page sends (rec2100-linear, which an HDR
 * canvas keeps and an SDR one clips); none where it can't be drawn: hatched (hatchIn). */
export const fillOf = (drawn: Drawn | null) => (drawn === null ? null : cssOf(drawn));

/** Light as a canvas's pixel: an HDR canvas's PQ signal (Rec. 2020), or an SDR canvas's Display P3,
 * sRGB-encoded, 1 at SDR white (CSS colours stop there). Each channel 0–1; none where it can't be
 * drawn: hatched (hatchIn). */
export const canvasRgb = (drawn: Drawn | null, hdr: boolean): Numbers | null => (drawn === null ? null : hdr ? drawn.pq : drawn.sdr);

export const DPR = () => Math.min(window.devicePixelRatio || 1, 3);

/** What a canvas paints where a colour can't be drawn: the swatches' hatching (index.css hatched), as
 * large on the page whatever the drawing's scale. `on`: the canvas on the page, whose styles it takes. */
export const hatchIn = (ctx: CanvasRenderingContext2D, on: HTMLCanvasElement = ctx.canvas): CanvasPattern => {
  const style = getComputedStyle(on);
  const [gap, line, strength] = ["--hatch-gap", "--hatch-line", "--hatch-strength"].map((name) => parseFloat(style.getPropertyValue(name)));
  // A line at 45° comes again every √2 of its period along a row: a tile of that many whole pixels.
  const size = Math.max(2, Math.round((gap + line) * Math.SQRT2 * DPR()));
  const tile = document.createElement("canvas");
  [tile.width, tile.height] = [size, size];
  const paint = tile.getContext("2d")!;
  paint.globalAlpha = strength;
  paint.strokeStyle = style.color;
  paint.lineWidth = line * DPR();
  paint.beginPath();
  // Its neighbours' corners too, so the line goes on across tiles.
  for (const x of [-size, 0, size]) {
    paint.moveTo(x - size, -size);
    paint.lineTo(x + 2 * size, 2 * size);
  }
  paint.stroke();
  const pattern = ctx.createPattern(tile, "repeat")!;
  pattern.setTransform(ctx.getTransform().inverse());
  return pattern;
};

/** The width an element is laid out at, following it. */
export const useWidth = (ref: React.RefObject<HTMLElement | null>) => {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    setWidth(element.getBoundingClientRect().width);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
};

/** A diagram's frame: its canvas (colours) under its SVG (the rest, its words small and muted). */
export const FRAME =
  "relative inline-block flex-none [&>canvas]:absolute [&>canvas]:inset-0 [&>canvas]:size-full [&>canvas]:text-ink [&>svg]:absolute [&>svg]:inset-0 [&>svg]:overflow-visible [&>svg]:fill-muted [&>svg]:text-[9px]";
/** What a diagram marks: a colour (ringed), and a centre or a white. */
export const MARK = "fill-transparent stroke-ink";

/** A diagram: its canvas (colours) under its SVG (the rest), `width` × `height` units at `scale`,
 * or as wide as its place without one; `items`: what hovering names (legend.tsx); `calculating`: drawn as it was while its next is made. */
export const Diagram = ({
  width,
  height,
  scale,
  draw,
  items,
  label,
  calculating = false,
  children,
}: {
  width: number;
  height: number;
  scale?: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
  items: () => readonly Item[];
  label: string;
  calculating?: boolean;
  children: ReactNode;
}) => {
  const hdr = HDR_CANVASES;
  const ref = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLSpanElement>(null);
  const fitted = useWidth(box);
  const at = scale ?? fitted / width;
  const pixels = at * DPR();
  const [w, h] = [Math.round(width * pixels), Math.round(height * pixels)];
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas || w === 0) return;
    const ctx = contextOf(canvas, hdr);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.setTransform(pixels, 0, 0, pixels, 0, 0);
    draw(ctx);
  }, [draw, hdr, w, h, pixels]);
  return (
    <span
      ref={box}
      className={FRAME}
      style={scale === undefined ? { width: "100%", aspectRatio: `${width} / ${height}` } : { width: width * scale, height: height * scale }}
    >
      {/* A canvas keeps its first context: HDR and SDR each get their own. */}
      <canvas key={hdr ? "hdr" : "sdr"} ref={ref} width={w} height={h} />
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" role="img" aria-label={label}>
        {children}
      </svg>
      <Legend width={width} height={height} items={items} />
      {calculating && <Calculating />}
    </span>
  );
};
