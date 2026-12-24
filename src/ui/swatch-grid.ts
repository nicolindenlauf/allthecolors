/**
 * The swatches of a stage in the stages table: every stage column as wide as the next, and every
 * stage of a view's row in the same grid, so swatch n is in the same place in each and they compare
 * at a glance. The grid is about square (⌈√N⌉ columns for N swatches), its swatches as large as fill
 * the column, within bounds; past as many columns as the column holds at the smallest, rows more.
 */

/** A stage column's width (its content, CSS px). */
export const STAGE_WIDTH = 140;
const GAP = 2;
const LARGEST = 26;
const SMALLEST = 6;

/** The most columns a stage column holds, each swatch at its smallest. */
const MOST = Math.floor((STAGE_WIDTH + GAP) / (SMALLEST + GAP));

/** The grid for N swatches: how many columns, and each swatch's side (CSS px, whole). */
export const swatchGrid = (n: number): { cols: number; size: number } => {
  const cols = Math.min(MOST, Math.max(1, Math.ceil(Math.sqrt(Math.max(1, n)))));
  return { cols, size: Math.min(LARGEST, Math.floor((STAGE_WIDTH - (cols - 1) * GAP) / cols)) };
};
