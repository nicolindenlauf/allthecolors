/**
 * What hovering says, wherever something says it: a box beside the pointer. `Tips`, once on the page, shows
 * what describes the element under the pointer (its aria-description, which a screen reader says too; an
 * empty one keeps what is around it from showing); a diagram its legend (legend.tsx).
 */
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Xy } from "../science/linear.ts";

/** The box, over the page, on the side of the pointer with more room, so nothing cuts it off; one too high
 * for the room there slides along the pointer until it fits (the space before it gives way). */
export const Tip = ({ at: [x, y], children }: { at: Xy; children: ReactNode }) => {
  const [width, height] = [document.documentElement.clientWidth, innerHeight];
  const [right, below] = [x < width / 2, y < height / 2];
  return createPortal(
    <span
      className={`pointer-events-none fixed inset-y-0 z-50 flex p-2.5 ${below ? "flex-col" : "flex-col-reverse"} ${right ? "items-start" : "items-end"}`}
      style={right ? { left: x, right: 0 } : { left: 0, right: width - x }}
    >
      <span className="min-h-0 shrink" style={{ flexBasis: below ? y : height - y }} />
      <span
        role="tooltip"
        className="flex max-h-full w-max max-w-[min(100%,28rem)] shrink-0 flex-col gap-1 overflow-hidden rounded-md border border-line bg-panel-2 px-2 py-1 text-xs wrap-anywhere whitespace-pre-wrap"
      >
        {children}
      </span>
    </span>,
    document.body,
  );
};

/** How long the pointer rests on something before the page says what it is (ms). */
const DELAY = 400;

export const Tips = () => {
  const [shown, setShown] = useState<{ text: string; at: Xy } | null>(null);
  useEffect(() => {
    let on: Element | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const hide = () => {
      clearTimeout(timer);
      setShown(null);
    };
    let at: Xy = [0, 0];
    const move = (e: PointerEvent) => {
      at = [e.clientX, e.clientY];
      const described = e.pointerType === "touch" || !(e.target instanceof Element) ? null : e.target.closest("[aria-description]");
      if (described === on) return;
      hide();
      on = described;
      // Read as it shows: it may say something else by then, or be gone.
      timer = setTimeout(() => {
        const text = described?.isConnected ? described.getAttribute("aria-description") : null;
        if (text) setShown({ text, at });
      }, DELAY);
    };
    const stop = new AbortController();
    const listen = { capture: true, passive: true, signal: stop.signal };
    document.addEventListener("pointermove", move, listen);
    // Pressed, typed or scrolled: said enough, until the pointer comes to something else.
    for (const event of ["pointerdown", "keydown", "scroll"]) document.addEventListener(event, hide, listen);
    document.documentElement.addEventListener("pointerleave", () => (hide(), (on = null)), { signal: stop.signal });
    return () => {
      stop.abort();
      clearTimeout(timer);
    };
  }, []);
  return shown && <Tip at={shown.at}>{shown.text}</Tip>;
};
