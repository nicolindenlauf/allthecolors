/**
 * The Functions family's foot: what the formulas call, as the sheet binds the library's functions
 * (hovering it shows its arrows: from every function's text, to every formula; its ⓘ, what it does),
 * and the functions the app brings (formulas/native), which are JavaScript and so only listed.
 */
import type { SheetHandle } from "@nico.lindenlauf/corollary";
import { useHandle, useLinkTarget } from "@nico.lindenlauf/corollary/react";
import { SECTIONS } from "../science/cited.ts";
import { doc, FUNCTIONS_WIDGET } from "../sheet/refs.ts";
import { useAbout } from "./entry.tsx";
import { toldClass } from "./look.ts";
import { ItemList } from "./science.tsx";
import { Value } from "./value.tsx";

/** The functions the app brings, as the Science section lists them. */
const BUILT_IN = SECTIONS.find(({ id }) => id === "formula-function")!;

/** What the formulas call: an arrow target, alone (it renders again with each thing hovered). */
const Called = ({ sheet }: { sheet: SheetHandle }) => {
  const widget = sheet.widget(FUNCTIONS_WIDGET);
  const state = useHandle(widget);
  const entry = state.entries.find((e) => e.id === "all");
  const link = useLinkTarget({ in: "widget", item: FUNCTIONS_WIDGET, entry: "all" });
  const { button, about } = useAbout({ ...doc("functions"), formula: entry?.formula }, "Formulas call");
  return (
    <div>
      <p {...link.props} className={`m-0 flex cursor-pointer flex-wrap items-baseline gap-1.5 rounded px-1 py-0.5 ${toldClass(link)}`}>
        <span className="text-muted">
          Formulas call
          {button}
        </span>{" "}
        {entry && <Value cell={widget.cell("all")} templates={entry.templates} />}
      </p>
      {about}
    </div>
  );
};

export const FunctionsFoot = ({ sheet }: { sheet: SheetHandle }) => (
  <div className="mt-2 flex flex-col gap-1.5 text-xs">
    <Called sheet={sheet} />
    <details>
      <summary className="text-muted">
        Built in, and all of{" "}
        <a href="https://mathjs.org/docs/reference/functions.html" target="_blank" rel="noreferrer">
          math.js
        </a>
      </summary>
      <p className="text-muted">In JavaScript: each needs what a formula can't reach (a colour's insides, the running formula, the view, a cache).</p>
      <ItemList section={BUILT_IN} />
    </details>
  </div>
);
