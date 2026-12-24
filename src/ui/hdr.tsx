/**
 * Colours drawn the way testufo.com/hdr draws them: in a canvas whose pixels are the Rec. 2100 PQ
 * signal itself, in float16, with extended tone mapping, so the browser hands them to the screen as
 * HDR. Chromium rasters the page itself in 8 bits, SDR, so a CSS colour stops at SDR white
 * whatever `color(…)` asks for; a canvas in rec2100-pq is composited as the HDR content it says it
 * is, as an HDR image is.
 *
 * Every swatch holds one such canvas, 1×1, stretched over it; a CSS colour stays underneath only
 * for browsers without these canvases (it stops at SDR white).
 */
import { useLayoutEffect, useRef } from "react";
import type { Numbers } from "../science/chain/chain.ts";

// The canvas HDR settings aren't in TypeScript's DOM types yet.
const CONTEXT = { colorSpace: "rec2100-pq", colorType: "float16", toneMapping: { mode: "extended" } } as unknown as CanvasRenderingContext2DSettings;
const IMAGE = { colorSpace: "rec2100-pq", pixelFormat: "rgba-float16" } as unknown as ImageDataSettings;
type Attributes = { colorSpace?: string; colorType?: string; toneMapping?: { mode?: string } };
type HdrCanvas = HTMLCanvasElement & { configureHighDynamicRange?: (options: { mode: string }) => void };

/** Asks a canvas for extended range (the older API; newer Chromium takes toneMapping in getContext). */
const extend = (canvas: HdrCanvas) => {
  try {
    canvas.configureHighDynamicRange?.({ mode: "extended" });
  } catch {
    // Not taken: toneMapping may be.
  }
};

const detect = (): { extended: boolean } | null => {
  if (typeof document === "undefined" || typeof ImageData === "undefined") return null;
  try {
    const canvas = document.createElement("canvas") as HdrCanvas;
    extend(canvas);
    const context = canvas.getContext("2d", CONTEXT);
    const attributes = context?.getContextAttributes() as Attributes | undefined;
    if (attributes?.colorSpace !== "rec2100-pq" || attributes.colorType !== "float16") return null;
    if ((new ImageData(1, 1, IMAGE) as ImageData & { pixelFormat?: string }).pixelFormat !== "rgba-float16") return null;
    return { extended: attributes.toneMapping?.mode === "extended" || typeof canvas.configureHighDynamicRange === "function" };
  } catch {
    return null;
  }
};

/** Whether this browser draws HDR canvases (Rec. 2100 PQ, float16), and asks for extended range. */
export const CANVAS_HDR = detect();

const contexts = new WeakMap<HTMLCanvasElement, CanvasRenderingContext2D>();
const SDR = { colorSpace: "display-p3" } as CanvasRenderingContext2DSettings;

/** A canvas's 2D context: HDR (Rec. 2100 PQ, float16, extended) or SDR (Display P3, 8 bits: what CSS
 * colours reach). A canvas keeps the first it is given: draw the other in a new canvas. */
export const contextOf = (canvas: HTMLCanvasElement, hdr: boolean): CanvasRenderingContext2D => {
  let context = contexts.get(canvas);
  if (context === undefined) {
    if (hdr) extend(canvas);
    context = canvas.getContext("2d", hdr ? CONTEXT : SDR)!;
    contexts.set(canvas, context);
  }
  return context;
};

/** A blank image for a canvas of either kind. */
export const imageFor = (width: number, height: number, hdr: boolean) =>
  new ImageData(width, height, hdr ? IMAGE : ({ colorSpace: "display-p3" } as ImageDataSettings));

/** Writes pixel i of an image (imageFor), opaque: an HDR canvas's PQ signal (R′G′B′, Rec. 2020
 * primaries) as it is, from 0 to 1 (0 where it is no number), or an SDR one's values (0–1) in 8 bits. */
export const putPixel = (image: ImageData, i: number, rgb: Numbers, hdr: boolean) => {
  const data = image.data as unknown as { [i: number]: number };
  rgb.forEach((v, k) => (data[4 * i + k] = hdr ? (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0) : Math.round(255 * v)));
  data[4 * i + 3] = hdr ? 1 : 255;
};

/** Writes a PQ signal (R′G′B′, Rec. 2020 primaries, 0–1) into a 1×1 canvas as it is: no conversion. */
export const paint = (canvas: HTMLCanvasElement, pq: Numbers) => {
  const image = imageFor(1, 1, true);
  putPixel(image, 0, pq, true);
  contextOf(canvas, true).putImageData(image, 0, 0);
};

/** Whether colours are drawn in HDR canvases: wherever the browser has them. */
export const HDR_CANVASES = CANVAS_HDR !== null;

/** A swatch's fill: its PQ signal in an HDR canvas over the swatch (nothing where the browser lacks
 * HDR canvases, or there is no colour). */
export const HdrFill = ({ pq }: { pq: Numbers | null }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const on = HDR_CANVASES && pq !== null;
  const [r, g, b] = pq ?? [0, 0, 0];
  useLayoutEffect(() => {
    if (on && ref.current) paint(ref.current, [r, g, b]);
  }, [on, r, g, b]);
  return on ? <canvas ref={ref} className="absolute inset-0 size-full [image-rendering:pixelated]" width={1} height={1} aria-hidden /> : null;
};
