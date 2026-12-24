/**
 * Your display: the encoding "Your display" names, the one you look at, and the conversion into it.
 * Every colour the page draws (the stages' swatches, the view cards, the diagrams, seeds, the picker)
 * goes there through the display conversion, the conversions' engine with its operators, from the
 * encoding the colour is in (drawerOf), and is handed to the browser as it takes it: the Rec. 2100
 * PQ signal in an HDR canvas (hdr.tsx), else CSS, up to SDR white. Where that conversion can't be
 * made (your display's encoding not valid, an operator refused), nothing is drawn, and it says why.
 */
import { DISPLAY_SCOPE, yourEncoding } from "../sheet/display-settings.ts";
import { displayItem } from "../sheet/settings.ts";
import { itemNow, nameNow, scopesOfItem, type HeldItem } from "../library/store.ts";
import { fromPreset, type Encoding } from "../science/encodings/index.ts";
import { intern, invalidReasons, SAME_LOOK } from "../science/colour.ts";
import type { Numbers } from "../science/chain/chain.ts";
import type { Vec3 } from "../science/linear.ts";
import { CSS_REFERENCE_WHITE, drawerOf, type Display, type Drawn, type Sent } from "../science/pipeline.ts";
import { useMade } from "./kept.ts";

/** Whether the browser parses CSS Color HDR's rec2100-pq (Chromium with experimental web platform
 * features); else swatches fall back to color(xyz-d65 …), extended. */
const SUPPORTED = new Map<string, boolean>();
/** Whether this browser takes `color(<fn> …)` (Chromium 159 takes rec2100-linear, not yet
 * rec2100-pq or rec2100-hlg, without its experimental features). */
export const supportsColour = (fn: string): boolean => {
  if (!SUPPORTED.has(fn)) SUPPORTED.set(fn, typeof CSS !== "undefined" && CSS.supports("color", `color(${fn} 0.5 0.5 0.5)`));
  return SUPPORTED.get(fn)!;
};
/** The HDR colour functions this browser takes. */
export const HDR_FUNCTIONS = ["rec2100-pq", "rec2100-hlg", "rec2100-linear"].filter(supportsColour);
/** Whether CSS can ask for light beyond SDR white here (else xyz-d65 past 1, which Chromium also
 * keeps, stands in). */
export const HDR_CSS = HDR_FUNCTIONS.length > 0;

/** Your display as the page draws for it: its encoding (as your display's settings give it, what they
 * give of it in place of the encoding's own) and the display conversion's operators, its name, and why
 * nothing can be drawn for it (null where it can): its encoding isn't valid, or the conversion chosen
 * isn't in the library. */
export type YourDisplay = Display & { name: string; invalid: string | null };

/** The encoding and the conversion "Your display" names. */
const chosen = () => ({ encoding: String(displayItem().display), conversion: String(displayItem().conversion) });
let last: {
  item: unknown;
  encoding: HeldItem<"encodings"> | undefined;
  conversion: HeldItem<"conversions"> | undefined;
  name: string;
  display: YourDisplay;
} | null = null;
/** Your display as it is kept: the same object for everything that draws with it (drawerFor keeps
 * what it makes by it), while it stays the same. */
const displayNow = (): YourDisplay => {
  const item = displayItem();
  const ids = chosen();
  const [held, conversion] = [itemNow("encodings", ids.encoding), itemNow("conversions", ids.conversion)];
  const name = nameNow("encodings", ids.encoding) ?? ids.encoding;
  if (last !== null && last.item === item && last.encoding === held && last.conversion === conversion && last.name === name) return last.display;
  const encoding = yourEncoding(held?.value.encoding ?? fromPreset("srgb"), item);
  const invalid = conversion === undefined ? `the display conversion chosen (${ids.conversion}) isn't in the library` : invalidReasons(encoding);
  // Without a conversion, nothing is drawn (drawerFor): its operators stand for none.
  const display = { encoding, choice: conversion?.value.choice ?? SAME_LOOK, name, invalid };
  last = { item, encoding: held, conversion, name, display };
  return display;
};
/** Your display, as "Your display" names it, and the conversion into it. */
export const useDisplay = (): YourDisplay =>
  useMade([DISPLAY_SCOPE, ...scopesOfItem("encodings", chosen().encoding), ...scopesOfItem("conversions", chosen().conversion)], displayNow);

/** How light in an encoding is drawn on your display (drawerOf), or why it can't be: made once per
 * encoding and display. */
export type Drawer = { draw: (light: Vec3) => Drawn | null; why: null } | { draw: null; why: string };
const drawers = new WeakMap<YourDisplay, Map<Encoding, Drawer>>();
export const drawerFor = (of: Encoding, display: YourDisplay): Drawer => {
  let mine = drawers.get(display);
  if (mine === undefined) drawers.set(display, (mine = new Map()));
  // One per encoding, however many copies of it the stages hold.
  const from = intern(of);
  let made = mine.get(from);
  if (made === undefined && display.invalid !== null) made = { draw: null, why: display.invalid };
  if (made === undefined) {
    try {
      made = { draw: drawerOf(from, display), why: null };
    } catch (e) {
      made = { draw: null, why: (e as Error).message };
    }
    if (mine.size > 500) mine.clear();
    mine.set(from, made);
  }
  return made;
};

/** CSS for what the page sends: rec2100-linear (1 = 203 cd/m² nominal) where the browser takes it,
 * else xyz-d65 (1 = SDR white), which Chromium also keeps past 1. */
export const cssOf = (sent: Pick<Sent, "css" | "nominal">): string =>
  supportsColour("rec2100-linear") ? sent.css : `color(xyz-d65 ${sent.nominal.map((v) => +(v / CSS_REFERENCE_WHITE).toFixed(5)).join(" ")})`;

/** Light as your display is sent it: CSS (for browsers without HDR canvases) and the PQ signal, and
 * how far the display conversion moved it (ΔE ITP); null where it can't be drawn. */
export type Shown = { css: string; pq: Numbers; moved: number };
export const shownOn = (light: Vec3, from: Encoding, display: YourDisplay): Shown | null => allShownOn([light], from, display)[0];
/** The same for lights in one encoding (an image's): its drawer looked up once. */
export const allShownOn = (lights: readonly Vec3[], from: Encoding, display: YourDisplay): (Shown | null)[] => {
  const { draw } = drawerFor(from, display);
  return lights.map((light) => {
    const drawn = draw?.(light) ?? null;
    return drawn && { css: cssOf(drawn), pq: drawn.pq, moved: drawn.moved() };
  });
};
