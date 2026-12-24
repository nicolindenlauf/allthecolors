/**
 * The library on the page: a dot marks what differs from its default (what a right-click resets),
 * right-click to reset at a key or a scope, a card's header and what opens it, an item's name.
 */
import { tare } from "@nico.lindenlauf/tare";
import type { HTMLAttributes, MouseEvent, ReactNode } from "react";
import { definitionOf } from "../library/families.ts";
import { keyOf } from "../library/paths.ts";
import type { FamilyId } from "../library/schema.ts";
import { takenOutBy, writeKey } from "../library/store.ts";
import { resetSettings } from "../sheet/settings.ts";
import { useAutoName, useDiffers, useItem } from "./kept.ts";
import { rawText } from "./raw.ts";

/** What is kept at a key or in a scope, or at several. */
type Paths = string | readonly string[];

/** A dot where something differs from its default, at a key or in a scope (or, given, in a card's
 * layout: settings.ts layoutScope). */
export const Changed = ({ path, layout }: { path?: Paths; layout?: string }) =>
  useDiffers(...[path].flat(), layout) ? (
    <span className="ml-1 leading-none font-bold text-in" role="img" aria-label="changed from its default">
      •
    </span>
  ) : null;

/** Whether to reset where that takes out items added (asking first; undo still brings them back);
 * yes where it takes out none. */
const resetConfirmed = (paths: readonly string[]): boolean => {
  const gone = paths.flatMap(takenOutBy);
  if (gone.length === 0) return true;
  const listed = gone.slice(0, 8).map(({ family, name }) => `• ${name} (${definitionOf(family).singular})`);
  if (gone.length > 8) listed.push(`• and ${gone.length - 8} more`);
  return window.confirm(
    `Resetting this takes out ${gone.length === 1 ? "an item you added" : `${gone.length} items you added`}:\n\n${listed.join("\n")}\n\nUndo brings ${gone.length === 1 ? "it" : "them"} back.`,
  );
};

/** Right-click resets what is at a key or in a scope (and nothing around it), asking first where that
 * takes out items added, and a card's layout with it where given (one undo step); Shift + right-click
 * leaves the browser its menu. */
export const resetOnRightClick = (path: Paths | undefined, layout?: string) =>
  path === undefined
    ? undefined
    : (event: MouseEvent) => {
        if (event.shiftKey) return;
        event.preventDefault();
        event.stopPropagation();
        const paths = [path].flat();
        if (!resetConfirmed(paths)) return;
        tare.batch(() => {
          paths.forEach(resetSettings);
          if (layout !== undefined) tare.reset(layout);
        });
      };

/** Right-click within leaves its surroundings alone (e.g. buttons in a header that resets). */
export const keepRightClick = (event: MouseEvent) => event.stopPropagation();

/** An item's name as a card's title: a heading until it is hovered or typed in (its size and weight the
 * card's to say). */
export const TITLE_INPUT = "min-w-0 flex-1 truncate rounded-[5px] border-transparent bg-transparent px-1 py-px hover:border-line focus:border-line";

/** A card's header, the same for every card: its name (an item's editable, NameField as
 * TITLE_INPUT; else a heading), the dot where it differs from its default at `changed`, then its
 * buttons. Right-click on it resets `changed` (an item: all of it); a click on it is `onClick`'s,
 * but on the name or a button, which keep theirs. */
export const CardHead = ({
  name,
  changed,
  layout,
  buttons,
  className = "",
  onClick,
  ...rest
}: { name: ReactNode; changed?: string; layout?: string; buttons?: ReactNode } & Omit<HTMLAttributes<HTMLElement>, "onContextMenu">) => (
  <header
    {...rest}
    className={`flex items-center gap-2 ${className}`}
    onClick={onClick && ((event) => !(event.target as HTMLElement).closest("input, button, select, label, textarea") && onClick(event))}
    onContextMenu={resetOnRightClick(changed, layout)}
  >
    {name}
    <Changed path={changed} layout={changed === undefined ? undefined : layout} />
    {buttons && (
      <span className="ml-auto flex items-center gap-0.5" onContextMenu={keepRightClick}>
        {buttons}
      </span>
    )}
  </header>
);

/** Opens a card, or closes it; `does`: what it does, open and closed, where that is more than the card. */
export const OpenButton = ({
  open,
  onClick,
  does = { open: "Close it", closed: "Open it: all of its settings" },
}: {
  open: boolean;
  onClick: () => void;
  does?: { open: string; closed: string };
}) => (
  <button type="button" aria-description={open ? does.open : does.closed} aria-expanded={open} onClick={onClick}>
    {open ? "▴" : "▾"}
  </button>
);

/** An item's name: its own, typed (entered on leaving the field), as it is on hover; left empty, the
 * item's values name it, as the placeholder shows. Right-click: its default name (empty, for a default
 * item). */
export const NameField = ({ family, id, label, className = "" }: { family: FamilyId; id: string; label: string; className?: string }) => {
  const own = useItem(family, id)?.value.name ?? "";
  const auto = useAutoName(family, id) ?? "";
  const nameKey = keyOf(family, id, "name");
  return (
    <input
      className={className}
      aria-label={label}
      defaultValue={own}
      key={own}
      placeholder={auto}
      onBlur={(e) => {
        const typed = e.target.value.trim();
        if (typed !== own) writeKey(nameKey, typed);
      }}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      onContextMenu={resetOnRightClick(nameKey)}
      aria-description={rawText(own)}
    />
  );
};
