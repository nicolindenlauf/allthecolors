/**
 * A widget as a card: its entries nested in their groups (settings/section.tsx), each an entry's row
 * (entry.tsx: its title, its arrows on hover; the ⓘ, with how it is calculated; its value or its
 * control). Right-clicking a value resets it, a group's heading what it holds, the title
 * the whole item (Shift + right-click: the browser's menu); a dot marks what differs from its default.
 */
import { HIDDEN, type EntryState, type GroupState, type WidgetHandle, type WidgetState } from "@nico.lindenlauf/corollary";
import { flexRender, useHandle, useInView, useLinkHolds, useLinkTarget, type Target } from "@nico.lindenlauf/corollary/react";
import { useMemo, useState, type ComponentProps, type MouseEvent, type ReactNode } from "react";
import { layoutScope } from "../sheet/settings.ts";
import { EntryRow } from "./entry.tsx";
import { CardHead } from "./library.tsx";
import { CARD_NOTE, OPEN_CARD, OPEN_HEAD, toldClass } from "./look.ts";
import { InForm, useFormOf } from "./settings/form.tsx";
import { Section } from "./settings/section.tsx";
import { Value } from "./value.tsx";

/** Right-click resets; Shift + right-click leaves the browser its menu. */
export const onReset = (reset: () => void) => (event: MouseEvent) => {
  if (event.shiftKey) return;
  event.preventDefault();
  reset();
};

// ─────────────────────────────────────────────────────────────── what arrows meet

/* Every arrow target renders again with each thing hovered. These render nothing else with it: what is
 * in them (a card's name and buttons, an entry's control, a section's entries) is given to them made. */

/** A card's header over what is in it, as its item's target. */
export const LinkedHead = ({ target, ...head }: { target: Target } & Omit<ComponentProps<typeof CardHead>, "className">) => {
  const link = useLinkTarget(target);
  return <CardHead {...head} {...link.props} className={`${OPEN_HEAD} ${toldClass(link)}`} />;
};
/** An entry's row as its target. */
const LinkedRow = ({ target, ...row }: { target: Target } & Omit<ComponentProps<typeof EntryRow>, "className" | "rowProps">) => {
  const link = useLinkTarget(target);
  return <EntryRow {...row} rowProps={link.props} className={toldClass(link)} />;
};
/** A section holding targets out of sight (folded). */
const HoldingSection = ({ held, ...section }: { held: Target[] } & Omit<ComponentProps<typeof Section>, "className" | "headProps">) => {
  const holds = useLinkHolds(held);
  return <Section {...section} headProps={held.length === 0 ? undefined : holds.props} className={held.length === 0 ? "" : toldClass(holds)} />;
};

// ─────────────────────────────────────────────────────────────── its entries, nested

/** Entries as they are grouped: an entry, or a group of them (and groups), in their order. A group
 * whose entries were moved apart is there for each run of them. */
type Branch = { entry: EntryState } | { group: GroupState; entries: EntryState[]; branches: Branch[] };
export const branchesOf = (entries: readonly EntryState[], depth = 0): Branch[] => {
  const branches: Branch[] = [];
  for (let i = 0; i < entries.length;) {
    const group = entries[i].groups[depth];
    if (group === undefined) {
      branches.push({ entry: entries[i++] });
      continue;
    }
    const held: EntryState[] = [];
    while (i < entries.length && entries[i].groups[depth]?.id === group.id) held.push(entries[i++]);
    branches.push({ group, entries: held, branches: branchesOf(held, depth + 1) });
  }
  return branches;
};

type InWidget = { widget: WidgetHandle; state: WidgetState; fixed: boolean };
const Branches = ({ branches, ...of }: { branches: Branch[] } & InWidget): ReactNode =>
  branches.map((branch) =>
    "entry" in branch ? (
      <Entry key={branch.entry.id} {...of} entry={branch.entry} />
    ) : (
      <EntryGroup key={`${branch.group.id} ${branch.entries[0].id}`} {...of} {...branch} />
    ),
  );

/** A group of entries as a section; folded, its heading stands for what it holds (their arrows end
 * there). */
const EntryGroup = ({ group, entries, branches, ...of }: { group: GroupState; entries: EntryState[]; branches: Branch[] } & InWidget) => {
  const [open, setOpen] = useState(true);
  const item = of.state.id;
  const held = useMemo(() => (open ? [] : entries.map(({ id }) => ({ in: "widget" as const, item, entry: id }))), [open, entries, item]);
  return (
    <HoldingSection meta={group.meta} open={open} setOpen={setOpen} held={held}>
      <Branches {...of} branches={branches} />
    </HoldingSection>
  );
};

/** A widget's entries, nested in their groups; `only`: those to draw (all of them without). `fixed`:
 * where they can't be hidden. Within the form their settings are of. */
export const Entries = ({ widget, only, fixed = false }: { widget: WidgetHandle; only?: (entry: EntryState) => boolean; fixed?: boolean }) => {
  const state = useHandle(widget);
  const shown = useMemo(() => state.entries.filter((entry) => !state.leftOut.includes(entry.id) && (only?.(entry) ?? true)), [state, only]);
  const branches = useMemo(() => branchesOf(shown), [shown]);
  return (
    <div className="flex flex-col">
      <Branches widget={widget} state={state} fixed={fixed} branches={branches} />
    </div>
  );
};

/** A widget's card, open (closed: App.tsx ClosedItem, its header the same). What it is, it is given:
 * `name` (a heading, or an item's NameField), `label` (an item's name, for assistive tech), `buttons`
 * and `note`. */
export const WidgetCard = ({
  widget,
  name,
  label,
  buttons,
  note,
}: {
  widget: WidgetHandle;
  name: ReactNode;
  label?: string;
  buttons?: ReactNode;
  note?: ReactNode;
}) => {
  const state = useHandle(widget);
  const inView = useInView<HTMLElement>(widget);
  const { meta } = state.def;
  const form = useFormOf(meta.item ?? "display");
  const told = note ?? meta.note;
  if (form === null) return null;
  return (
    <section ref={inView} className={`${OPEN_CARD} @container`} aria-label={label ?? meta.title}>
      <LinkedHead target={{ in: "widget", item: state.id }} changed={meta.key} layout={layoutScope(state.id)} name={name} buttons={buttons} />
      {told && <p className={CARD_NOTE}>{told}</p>}
      <InForm form={form}>
        <Entries widget={widget} />
      </InForm>
      {state.hidden.length > 0 && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1 text-xs text-muted">
          Hidden:
          {state.hidden.map(({ id, def }) => (
            <button key={id} type="button" aria-description="Show it again" onClick={() => widget.resetPosition(id)}>
              {def.meta.title} ↺
            </button>
          ))}
        </div>
      )}
    </section>
  );
};

const Entry = ({ widget, state, entry, fixed }: { entry: EntryState } & InWidget) => {
  const { def, editor, templates } = entry;
  const { meta } = def;
  const cell = widget.cell(entry.id);
  return (
    <LinkedRow
      target={{ in: "widget", item: state.id, entry: entry.id }}
      meta={meta}
      formula={meta.setting === undefined ? entry.formula : undefined}
      wide={def.renderer === "compiled"}
      resetKey={meta.key}
      value={editor !== null && templates.editor !== null ? flexRender(templates.editor, editor) : <Value cell={cell} templates={templates} />}
      tools={
        !fixed && (
          <button type="button" aria-description="Hide" onClick={() => widget.move([entry.id], HIDDEN)}>
            ×
          </button>
        )
      }
    />
  );
};
