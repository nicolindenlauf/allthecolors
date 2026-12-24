/**
 * What a function formulas call is that can't be written in their own language, as it needs a colour's
 * insides, the view or a cache: a file each in this folder, named by its id, which is its name in a
 * formula, its default export made by defineFormulaFunction. One that can be is an item of the library.
 */
import type { Block } from "../../blocks/define.ts";
import type { Numbers } from "../../science/chain/chain.ts";
import type { Colour } from "../../science/colour.ts";
import type { Encoding, HopChoice } from "../../science/encodings/index.ts";

/** Where a view sends its colours: its output encoding, through the operators of its output
 * conversion. */
export type ViewOutput = { encoding: Encoding; choice: HopChoice };

/** What such a function can read of the formula running: what a formula itself can't reach. */
export type Running = {
  /** The encoding the formula works in: the pipeline's working encoding. */
  working: Encoding;
  /** Where the view sends its colours. */
  output: ViewOutput;
  /** A colour in ICtCp as ΔE ITP compares it, beside the working encoding's adopted white (worked out once
   * per run). */
  itp: (colour: Colour) => Numbers;
  /** A colour in CIELAB as the view's display shows it, as Glasbey et al. measure (worked out once
   * per run). */
  shown: (colour: Colour) => Numbers;
  /** Says of what it gives what the view should know, a sentence: a permanent note under the palette (once,
   * however often it is said). */
  note: (text: string) => void;
};

export type FormulaFunction = Block & {
  /** Its arguments' names, in its call's order. */
  args: string[];
  /** Its call written out: TeX, ${args[0]}, ${args[1]}, … its arguments written out. */
  tex: string;
  call: (running: Running, ...args: unknown[]) => unknown;
};
export const defineFormulaFunction = (f: FormulaFunction): FormulaFunction => f;
