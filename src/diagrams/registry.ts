/** The diagrams a view can draw (a folder each, its index.ts what it plots: define.ts). How each is drawn
 * is the page's alone (ui/drawings.tsx), so the workers don't load it. */
import { collect, type Files } from "../blocks/collect.ts";
import type { Diagram } from "./define.ts";

export const DIAGRAMS = collect("diagram", import.meta.glob("./*/index.ts", { eager: true }) as Files<Diagram>);
