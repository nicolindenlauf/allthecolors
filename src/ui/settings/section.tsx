/**
 * Settings nested as they are: each group a section under its heading (what it does, behind ⓘ; a dot
 * where something in it differs from its default, right-click resetting all of it; folded by a click
 * on its heading), its settings and groups in it, indented. An item's widget draws its entries in
 * sections (widget.tsx).
 */
import type { GroupMeta } from "@nico.lindenlauf/corollary";
import type { HTMLAttributes, ReactNode } from "react";
import { useAbout } from "../entry.tsx";
import { Changed, resetOnRightClick } from "../library.tsx";
import { useTitle } from "../words.ts";

export const Section = ({
  meta,
  open,
  setOpen,
  headProps,
  className = "",
  children,
}: {
  meta: GroupMeta;
  open: boolean;
  setOpen: (open: boolean) => void;
  headProps?: HTMLAttributes<HTMLElement> & { [data: `data-${string}`]: string };
  className?: string;
  children: ReactNode;
}) => {
  const title = useTitle(meta);
  const { button, about } = useAbout(meta, title);
  const { keys } = meta;
  return (
    <section className="mt-1.5" aria-label={title}>
      <h4 {...headProps} className={`flex items-center gap-1 rounded-md px-1 ${className}`} onContextMenu={resetOnRightClick(keys)}>
        <button
          type="button"
          className="border-0 bg-transparent px-0 py-0.5 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase hover:text-ink"
          aria-expanded={open}
          aria-description={open ? "Fold it" : "Unfold it"}
          onClick={() => setOpen(!open)}
        >
          <span aria-hidden className="inline-block w-3">
            {open ? "▾" : "▸"}
          </span>
          {title}
        </button>
        <Changed path={keys} />
        {button}
      </h4>
      {about}
      {open && <div className="ml-1.5 flex flex-col border-l border-line pl-1.5">{children}</div>}
    </section>
  );
};
