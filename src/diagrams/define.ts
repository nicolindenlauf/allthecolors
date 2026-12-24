/**
 * What a diagram a view can draw is: a folder, named by its id, as it is two things: what it plots (its
 * index.ts, its default export made by defineDiagram: calculated in the workers, plain data out) and how
 * that is drawn (its draw.tsx, on the page alone: ui/drawings.tsx).
 */
import type { Block } from "../blocks/define.ts";
import type { Setting } from "../library/schema.ts";
import type { Encoding } from "../science/encodings/index.ts";
import type { Stage } from "../science/pipeline.ts";

/** What a view's diagrams are made from: the encodings it is in (your display's the page adds, as it
 * draws them), and its output's colours. */
export type DiagramInput = {
  /** The encoding the seeds are in. */
  input: Encoding;
  /** The one the palette is made in. */
  working: Encoding;
  /** The output's colours, in its encoding, with the output conversion's record (how far each moved). */
  shown: Stage;
};

export type Diagram<View = unknown> = Block & {
  /** What its drawing shows, part by part. */
  legend: string;
  /** Its own settings: what a diagram of the library of this type sets. */
  settings: readonly Setting[];
  of: (from: DiagramInput, settings: Record<string, unknown>) => View;
};
export const defineDiagram = <View>(diagram: Diagram<View>): Diagram<View> => diagram;
