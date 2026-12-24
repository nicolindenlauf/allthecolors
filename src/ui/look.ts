/**
 * The looks several components share (Tailwind classes): a card, a swatch, a notice, and what hovering
 * tells a target. Each other look is written where it is drawn.
 */
import type { LinkTold } from "@nico.lindenlauf/corollary/react";

/** A number as a card writes it: `d` decimals; — where it is none (not finite). */
export const fmt = (v: number, d = 4) => (Number.isFinite(v) ? String(+v.toFixed(d)) : "—");

/** A card: a view's, the stages table's. */
export const CARD = "rounded-xl border border-line bg-panel px-3 py-2.5";
/** A card that closes to its header (a library item's, your display's, export and import): the same
 * around its header on every side, open and closed, so that stays where it is; what is under it (a little
 * further in, as its title's text is), and the ground, each state's own. Open, its header (OPEN_HEAD), its note (CARD_NOTE), what it holds; closed, its header
 * alone, which opens it. */
const CLOSING_CARD = "rounded-xl border border-line p-2";
export const OPEN_CARD = `${CLOSING_CARD} bg-panel [&>:not(:first-child)]:mx-[5px]`;
/** Its title where it isn't an item's to type in, its text where theirs is (library.tsx TITLE_INPUT). */
export const CARD_TITLE = "px-[5px] font-semibold";
export const OPEN_HEAD = "mb-1.5 rounded-md";
export const CARD_NOTE = "mb-1.5 text-muted";
export const CLOSED_CARD = `${CLOSING_CARD} cursor-pointer bg-panel-2 hover:border-arrow`;

/** A swatch: its colour (its background, or an HDR canvas over it), outlined over the canvas. */
export const SWATCH =
  "relative inline-block flex-none overflow-hidden rounded before:pointer-events-none before:absolute before:inset-0 before:z-1 before:rounded-[inherit] before:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-ink)_12%,transparent)]";
/** A swatch's colour moved noticeably on the way: a corner marked. */
export const MOVED =
  "after:absolute after:top-0 after:right-0 after:z-1 after:border-solid after:opacity-70 after:[border-color:transparent_var(--color-ink)_transparent_transparent] after:[border-width:0_7px_7px_0]";

/** A setting's field (a list, a number in its unit, a line of text, a seed): it fills its line of the
 * setting's row, the setting's button after it, and gives way to a line of its own only below 10rem;
 * so in a card every field ends at the same edge. */
export const FIELD = "min-w-0 flex-[1_1_10rem]";

/** What a notice is: breaking a rule (it stops what reads it), unusual, or a remark. */
export const NOTICE = { invalid: "text-far", unusual: "text-near", note: "text-muted" } as const;
export const NOTICE_TEXT = "text-[11px] leading-tight";

/** What hovering tells a target: shown (hovered), or related to the one shown, steps away. Over any
 * background of its own. */
export const toldClass = ({ shown, related }: LinkTold) => (shown ? "bg-arrow/20!" : related === null ? "" : related === 1 ? "bg-arrow/10!" : "bg-arrow/5!");
