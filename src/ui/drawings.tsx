/** A diagram drawn: its draw.tsx (diagrams/), by its id, for your display. */
import { memo, useDeferredValue } from "react";
import { DIAGRAMS } from "../diagrams/registry.ts";
import type { DiagramValue } from "../sheet/refs.ts";
import type { Drawing } from "./diagram.tsx";
import { useDisplay } from "./display.tsx";

const files = import.meta.glob("../diagrams/*/draw.tsx", { eager: true }) as Record<string, { default: Drawing<unknown> }>;
/** The drawing of each diagram; one without a draw.tsx stops the page as it loads. */
const DRAWINGS = Object.fromEntries(
  DIAGRAMS.ids.map((id) => {
    const found = files[`../diagrams/${id}/draw.tsx`]?.default;
    if (found === undefined) throw new Error(`The diagram ${JSON.stringify(id)} has no draw.tsx with a default export`);
    return [id, memo(found)];
  }),
);

/** A diagram's value drawn. A drawing takes a while (a colour for each of its points), so it comes
 * after the rest of the page: the swatches show first, and a changed one stays as it was until its
 * next is ready. */
export const DiagramView = ({ value, ...size }: { value: DiagramValue; scale?: number; compact?: boolean }) => {
  const shown = useDeferredValue(value, null);
  const screen = useDeferredValue(useDisplay());
  if (shown === null) return <DiagramPlace />;
  const Drawing = DRAWINGS[shown.type];
  return <Drawing value={shown.view} screen={screen} {...size} />;
};

/** Where a diagram will be. */
export const DiagramPlace = () => <span className="block aspect-4/3 w-full rounded-lg bg-ink/5" />;
