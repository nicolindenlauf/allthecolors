/**
 * The Views table drawn twice: as comparison cards (a view each: what it compares, chosen from the
 * library, its palette as the page sends it, large, with ΔE ITP per swatch, its diagrams to slide
 * through, and the rest of its settings), and as the
 * stages table (every stage of every view, a column each, its title where arrows meet it).
 */
import type { CellState, ColumnState, EntryState, GroupRun, RowState, SheetHandle, TableHandle } from "@nico.lindenlauf/corollary";
import { useHandle, useInView, useLinkTarget } from "@nico.lindenlauf/corollary/react";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { itemScope } from "../library/paths.ts";
import type { FamilyId } from "../library/schema.ts";
import { addItem, duplicateItem, moveItem, removeItem, restoreItem } from "../library/store.ts";
import { isNoticeable, movesOf, type Deltas, type Stage } from "../science/pipeline.ts";
import type { StepId } from "../science/encodings/index.ts";
import { doc, widgetIdOf, type DiagramValue } from "../sheet/refs.ts";
import { VIEWS_TABLE } from "../sheet/views.ts";
import { useDisplay } from "./display.tsx";
import { DiagramPlace, DiagramView } from "./drawings.tsx";
import { useFamily, useItem, useName } from "./kept.ts";
import { NameField, resetOnRightClick, TITLE_INPUT } from "./library.tsx";
import { CARD, fmt, toldClass } from "./look.ts";
import { InForm, useFormOf } from "./settings/form.tsx";
import { SeedingContext, type Seeding } from "./settings/seed.tsx";
import { STAGE_WIDTH, swatchGrid } from "./swatch-grid.ts";
import { COUNT, declared } from "../formulas/index.ts";
import { useAbout } from "./entry.tsx";
import { deltaClass, movedIn, moverName, NotDrawn, Patch, useImageShown } from "./templates.tsx";
import { Calculating, useSettled, Value } from "./value.tsx";
import { Entries, LinkedHead } from "./widget.tsx";
import { useWords } from "./words.ts";

const viewIdOf = (key: string) => (JSON.parse(key) as string[])[0];

// ─────────────────────────────────────────────────────────────── cards

/** The views, each in its slot (its id: a file names the slot a view lands in): the first empty one
 * adds one, those after it are left empty, a card for each run of them (a file may name a slot far
 * on). */
export const CompareCards = ({ table, sheet }: { table: TableHandle; sheet: SheetHandle }) => {
  const state = useHandle(table);
  // A card per view (the steps under a view are its table rows').
  const views = new Map(state.rows.filter((row) => row.depth === 0).map((row) => [Number(viewIdOf(row.key)), row]));
  // The diagram every card shows, so the views compare by the same one.
  const [diagram, setDiagram] = useState<string | null>(null);
  let open = 0;
  while (views.has(open)) open++;
  // What a view added in it copies: the last one before it, else the first after it.
  const taken = [...views.keys()].sort((a, b) => a - b);
  const copied = taken.filter((slot) => slot < open).at(-1) ?? taken[0];
  const cards: ReactNode[] = [];
  /** The empty slots from `from` to `to`: the first empty one adds a view, the others are left empty. */
  const empty = (from: number, to: number) => {
    if (from === open) {
      cards.push(
        <button
          key={`slot ${open}`}
          type="button"
          className={`${CARD} min-h-30 border-dashed text-muted`}
          aria-description={
            copied === undefined
              ? `Add the first view, as it comes, in slot ${open}`
              : `Add a view in slot ${open}: a copy of the one in slot ${copied}, to change`
          }
          onClick={() => (copied === undefined ? addItem("views") : duplicateItem("views", String(copied)))}
        >
          + Another view
        </button>,
      );
      from++;
    }
    if (from <= to)
      cards.push(
        <p key={`slot ${from}`} className={`${CARD} min-h-30 border-dashed text-xs text-muted`}>
          {from === to ? `Slot ${from}: empty` : `Slots ${from}–${to}: empty`}
        </p>,
      );
  };
  let next = 0;
  for (const slot of taken) {
    if (slot > next) empty(next, slot - 1);
    const row = views.get(slot)!;
    cards.push(
      <ViewCard
        key={row.key}
        table={table}
        sheet={sheet}
        row={row}
        slot={slot}
        columns={[...state.columns, ...state.hidden]}
        diagram={diagram}
        setDiagram={setDiagram}
      />,
    );
    next = slot + 1;
  }
  if (open === next) empty(open, open);
  return <div className="grid grid-cols-[repeat(auto-fill,minmax(420px,1fr))] gap-3">{cards}</div>;
};

/** A family's default items taken out: a click brings one back as it was, a right-click as it
 * comes. */
export const Removed = ({ family }: { family: FamilyId }) => {
  const { removed } = useFamily(family);
  if (removed.length === 0) return null;
  return (
    <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
      Removed:
      {removed.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          className="rounded-full border-0 bg-transparent px-2 py-px text-muted line-through hover:no-underline"
          onClick={() => restoreItem(family, id)}
          onContextMenu={resetOnRightClick(itemScope(family, id))}
          aria-description="Bring it back as it was (right-click: as it comes)"
        >
          {name}
        </button>
      ))}
    </p>
  );
};

/** A cell of the table as drawn, and whether it is being calculated again (meanwhile as it was: useSettled). */
const useCellValue = <T,>(table: TableHandle, row: string, column: string) => {
  const cell = useMemo(() => table.cell(row, column), [table, row, column]);
  const { state, calculating } = useSettled(cell);
  return { ...(state as CellState & { value?: T; message?: string | null }), calculating };
};

/** What a view compares, above its palette; what it gives its generator's formula (its seeds, their
 * encoding, its parameters) and the rest of its settings, at the card's bottom. Both are its widget's
 * entries. */
const CHOSEN = new Set(["generator", "pipeline", "output"]);
const isChosen = ({ id }: EntryState) => CHOSEN.has(id);
const isRest = ({ id, def }: EntryState) => def.meta.setting !== undefined && !CHOSEN.has(id);

/** Where a view's seeds are given (their encoding: its own, else its pipeline's working one) and go:
 * through its pipeline to its output, which their picker marks. */
const useSeeding = (id: string): Seeding | null => {
  const view = useItem("views", id)?.value;
  const pipeline = useItem("pipelines", view?.pipeline)?.value;
  const working = useItem("encodings", pipeline?.working)?.value.encoding;
  const seedsIn = useItem("encodings", view?.seedsIn ?? pipeline?.working)?.value.encoding;
  const input = useItem("conversions", pipeline?.input)?.value.choice;
  const outputChoice = useItem("conversions", pipeline?.output)?.value.choice;
  const output = useItem("encodings", view?.output)?.value;
  const name = useName("encodings", view?.output);
  return useMemo(
    () =>
      working === undefined || seedsIn === undefined || input === undefined || outputChoice === undefined || output === undefined || name === undefined
        ? null
        : { encoding: seedsIn, name, working, input, output: output.encoding, outputChoice },
    [working, seedsIn, input, outputChoice, output, name],
  );
};

const ViewCard = ({
  table,
  sheet,
  row,
  slot,
  columns,
  diagram,
  setDiagram,
}: {
  table: TableHandle;
  sheet: SheetHandle;
  row: RowState;
  slot: number;
  columns: ColumnState[];
} & ShownDiagram) => {
  const id = viewIdOf(row.key);
  const view = useItem("views", id);
  const widget = sheet.widget(widgetIdOf("views", id));
  const inView = useInView<HTMLElement>(widget);
  const form = useFormOf({ family: "views", id });
  const seeding = useSeeding(id);
  // What the view outputs, drawn as your display can show it.
  const shown = useCellValue<Stage>(table, row.key, "encoded");
  const palette = useCellValue<Stage>(table, row.key, "palette");
  const deltas = useCellValue<Deltas>(table, row.key, "deltaE");
  // The library's diagrams, in its order (hidden from the table or not).
  const diagrams = columns.filter((c) => c.def.kind === "diagram");
  if (view === undefined || form === null) return null;
  // The ΔE ITP of the palette shown: none while they are worked out again for a newer one (each stays
  // as it was until its next is there, so the palette can be the newer), as they are of another.
  const deltasOf = deltas.status === "ready" && !(deltas.calculating && !shown.calculating) ? deltas.value : undefined;
  return (
    <InForm form={form}>
      <article ref={inView} className={`${CARD} @container pt-2`}>
        <LinkedHead
          target={{ in: "widget", item: widgetIdOf("views", id) }}
          changed={itemScope("views", id)}
          name={
            <>
              <span className="shrink-0 text-xs text-muted tabular-nums">slot {slot}</span>
              <NameField family="views" id={id} label="View name" className={`${TITLE_INPUT} text-[15px] font-semibold`} />
            </>
          }
          buttons={
            <>
              <button
                type="button"
                aria-description={`Move it into slot ${slot - 1} (a view there comes into slot ${slot})`}
                disabled={slot === 0}
                onClick={() => moveItem("views", id, -1)}
              >
                ◂
              </button>
              <button
                type="button"
                aria-description={`Move it into slot ${slot + 1} (a view there comes into slot ${slot})`}
                onClick={() => moveItem("views", id, 1)}
              >
                ▸
              </button>
              <button type="button" aria-description="Add a view like this one, in the first empty slot" onClick={() => duplicateItem("views", id)}>
                ⧉
              </button>
              <button type="button" aria-description="Remove this view, its slot left empty (undo brings it back)" onClick={() => removeItem("views", id)}>
                🗑
              </button>
            </>
          }
        />
        <Entries widget={widget} only={isChosen} fixed />
        <div className="relative my-1.5 flex min-h-21 flex-wrap gap-2">
          {shown.status === "ready" && shown.value ? (
            <OutputSwatches stage={shown.value} deltas={deltasOf} />
          ) : shown.status === "failed" ? (
            <p className="whitespace-pre-wrap text-far">⚠ {shown.message}</p>
          ) : shown.status === "pending" ? (
            <p className="text-muted">Calculating…</p>
          ) : (
            <p className="text-muted">—</p>
          )}
          {(shown.calculating || deltas.calculating) && <Calculating />}
        </div>
        {shown.status === "ready" && shown.value && <NotDrawn from={[shown.value.encoding]} className="text-xs" />}
        {palette.status === "ready" &&
          palette.value?.notes?.map((note) => (
            <p key={note} className="text-xs text-near">
              {note}
            </p>
          ))}
        {diagrams.length > 0 && <CardDiagrams table={table} row={row.key} columns={diagrams} diagram={diagram} setDiagram={setDiagram} />}
        {shown.status === "ready" && shown.value && (
          <p className="mt-2 mb-1 text-xs text-muted">
            <OnTheWay stage={shown.value} />
            {deltasOf?.closest && ` Closest pair in the output: ΔE ITP ${deltasOf.closest.delta.toFixed(1)}.`}
          </p>
        )}
        <SeedingContext.Provider value={seeding}>
          <Entries widget={widget} only={isRest} fixed />
        </SeedingContext.Provider>
      </article>
    </InForm>
  );
};

/** What the output conversion moved a view's colours by: each step that did noticeably, how many, and by
 * how much at most. */
const OnTheWay = ({ stage }: { stage: Stage }) => {
  const words = useWords();
  const moves = movesOf(stage).map(
    ({ mover, each }) =>
      `${moverName(mover, words)} moved ${each.filter(isNoticeable).length} of ${each.length} colours by up to ΔE ITP ${fmt(Math.max(...each), 1)}`,
  );
  return moves.length > 0 ? `On the way: ${moves.join(" · ")}.` : "On the way: no colour moved by ΔE ITP 1 or more.";
};

/** A view's output, large: each colour as your display can show it, marked where the output
 * conversion moved it, its ΔE ITP under it. */
const OutputSwatches = ({ stage, deltas }: { stage: Stage; deltas: Deltas | undefined }) => {
  const shown = useImageShown(stage, useDisplay());
  const moved = movedIn(stage);
  return stage.coords.map((coords, i) => (
    <span key={i} className="flex flex-col items-center gap-0.5">
      <Patch shown={shown[i]} raw={coords} moved={moved[i]} size="lg" />
      <small className={deltas ? deltaClass(deltas.each[i]) : ""}>{deltas ? `ΔE ${deltas.each[i].toFixed(1)}` : ""}</small>
    </span>
  ));
};

/** The diagram the cards show, by its column (none chosen, or one no longer there: the first). */
type ShownDiagram = { diagram: string | null; setDiagram: (column: string) => void };

/** A card's diagrams, one at a time, sliding sideways as the rail under them says: the wheel stays the
 * page's, and the 3D diagram's zoom. All are drawn, as high as the highest: nothing around them moves
 * with the one shown. They are cut off at the card's edges, past its padding, which their labels reach
 * into. */
const CardDiagrams = ({ table, row, columns, diagram, setDiagram }: { table: TableHandle; row: string; columns: ColumnState[] } & ShownDiagram) => {
  const current = Math.max(
    0,
    columns.findIndex(({ id }) => id === diagram),
  );
  return (
    <section className="mt-2.5 mb-2" aria-label="Diagrams">
      <div className="-mx-3 grid overflow-x-clip px-3">
        {columns.map((column, i) => (
          <DiagramSlide key={column.id} table={table} row={row} column={column} from={i - current} />
        ))}
      </div>
      {columns.length > 1 && (
        <nav className="mt-1 flex items-center justify-center gap-0.5" aria-label="Which diagram">
          <button
            type="button"
            className={RAIL_BUTTON}
            aria-description="Show the diagram before"
            disabled={current === 0}
            onClick={() => setDiagram(columns[current - 1].id)}
          >
            ◂
          </button>
          {columns.map((column, i) => (
            <DiagramDot key={column.id} column={column} shown={i === current} onClick={() => setDiagram(column.id)} />
          ))}
          <button
            type="button"
            className={RAIL_BUTTON}
            aria-description="Show the next diagram"
            disabled={current === columns.length - 1}
            onClick={() => setDiagram(columns[current + 1].id)}
          >
            ▸
          </button>
        </nav>
      )}
    </section>
  );
};
const RAIL_BUTTON = "grid size-6 place-items-center border-0 bg-transparent p-0 text-muted enabled:hover:text-ink";

/** One of them under its name, `from` places from the one shown: left of it, or right (the card's padding
 * between them). */
const DiagramSlide = ({ table, row, column, from }: { table: TableHandle; row: string; column: ColumnState; from: number }) => {
  const cell = useCellValue<DiagramValue>(table, row, column.id);
  const title = useColumnTitle(column);
  const { button, about } = useAbout({ ...column.def.meta, formula: column.formula }, title);
  return (
    <div
      className={`col-start-1 row-start-1 min-w-0 transition-[translate,visibility] duration-300 motion-reduce:transition-none ${from === 0 ? "" : "invisible"}`}
      style={{ translate: `calc(${from} * (100% + 1.5rem))` }}
      inert={from !== 0}
    >
      <h4 className="mb-1 text-xs font-semibold">
        {title}
        {button}
      </h4>
      {about}
      <div className="relative">
        {cell.status === "ready" && cell.value ? (
          <DiagramView value={cell.value} />
        ) : cell.status === "failed" ? (
          <p className="whitespace-pre-wrap text-far">⚠ {cell.message}</p>
        ) : (
          <DiagramPlace />
        )}
        {cell.calculating && <Calculating />}
      </div>
    </div>
  );
};

const DiagramDot = ({ column, shown, onClick }: { column: ColumnState; shown: boolean; onClick: () => void }) => {
  const title = useColumnTitle(column);
  return (
    <button type="button" className={`group/dot ${RAIL_BUTTON}`} aria-description={`Show ${title}`} aria-label={title} aria-current={shown} onClick={onClick}>
      <span className={`size-2 rounded-full ${shown ? "bg-arrow" : "bg-ink/25 group-hover/dot:bg-ink/50"}`} />
    </button>
  );
};

// ─────────────────────────────────────────────────────────────── the stages

const groupsRow = (levels: GroupRun[][], shown: ColumnState[]) => {
  const level = levels[0] ?? [];
  return level
    .map((run) => ({ title: run.group?.meta.title ?? "", span: run.slots.filter((s) => shown.some((c) => c.id === s)).length }))
    .filter((g) => g.span > 0);
};

const StagesHead = () => {
  const link = useLinkTarget({ in: "table", item: VIEWS_TABLE });
  return (
    <header {...link.props} className={`mb-1.5 flex items-baseline gap-2 rounded-md ${toldClass(link)}`}>
      <h3 className="font-semibold">Stages</h3>
      <small className="text-muted">every view, stage by stage: hover a title for its arrows, ⓘ for what it does</small>
    </header>
  );
};

export const StagesTable = ({ table }: { table: TableHandle }) => {
  const state = useHandle(table);
  const shown = state.columns.filter((c) => !state.leftOut.includes(c.id));
  const groups = groupsRow(state.groups, shown);
  return (
    <section className={CARD} aria-label="Stages">
      <StagesHead />
      <div className="overflow-x-auto">
        <table className={TABLE} style={{ "--stage-width": `${STAGE_WIDTH}px` } as CSSProperties}>
          <thead>
            <tr>
              {groups.map((g, i) => (
                <th key={i} colSpan={g.span} className="border-b-0! text-[11px] font-normal tracking-[0.08em] text-muted uppercase">
                  {g.title}
                </th>
              ))}
            </tr>
            <tr>
              {shown.map((column) => (
                <ColumnHead key={column.id} column={column} />
              ))}
            </tr>
          </thead>
          <tbody>
            {state.rows.map((row) => (
              <StagesRow key={row.key} table={table} row={row} columns={shown} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

const StagesRow = ({ table, row, columns }: { table: TableHandle; row: RowState; columns: ColumnState[] }) => {
  // One grid for every stage of the view: as many swatches as its palette has.
  const id = viewIdOf(row.key);
  const view = useItem("views", id)?.value;
  const generator = useItem("generators", view?.generator)?.value;
  if (view === undefined) return null;
  const grid = swatchGrid(Number(view.own.params[COUNT] ?? declared(generator?.formula ?? "")?.params.find((p) => p.name === COUNT)?.default ?? 1));
  return (
    <tr style={{ "--swatch-cols": grid.cols, "--swatch-size": `${grid.size}px` } as CSSProperties}>
      {columns.map((column) => (
        <td key={column.id} className={columnClass(column)}>
          <StageValue table={table} row={row} column={column} />
        </td>
      ))}
    </tr>
  );
};

/** Every cell ruled under, its content at its top. */
const TABLE =
  "border-collapse text-[13px] [&_:is(th,td)]:border-b [&_:is(th,td)]:border-line [&_:is(th,td)]:px-2 [&_:is(th,td)]:py-1.5 [&_:is(th,td)]:text-left [&_:is(th,td)]:align-top";
/** A column's look: a stage's as wide as the next (its content's width, and its padding), the
 * views' names bold. */
const columnClass = (column: ColumnState) =>
  column.def.kind === "stage"
    ? "w-[calc(var(--stage-width)+16px)] max-w-[calc(var(--stage-width)+16px)] min-w-[calc(var(--stage-width)+16px)]"
    : column.id === "name"
      ? "font-semibold whitespace-nowrap"
      : "";

/** A column's title: a library item's (a diagram's) as the library calls it now. */
const useColumnTitle = ({ def: { meta } }: ColumnState): string => useName(meta.item?.family, meta.item?.id) ?? meta.title;

/** A column's head: its title, its ⓘ (with how it is calculated). */
const ColumnHead = ({ column }: { column: ColumnState }) => {
  const link = useLinkTarget({ in: "table", item: VIEWS_TABLE, column: column.id });
  const title = useColumnTitle(column);
  const { button, about } = useAbout({ ...column.def.meta, formula: column.formula }, title);
  return (
    <th {...link.props} className={`cursor-default ${columnClass(column)} ${toldClass(link)}`}>
      <span className={column.def.kind === "stage" ? "" : "whitespace-nowrap"}>
        {title}
        {button}
      </span>
      {about}
    </th>
  );
};

/** A row's cell: a view's, or a step's under it (only what a conversion made shows there). */
const StageValue = ({ table, row, column }: { table: TableHandle; row: RowState; column: ColumnState }) => {
  const cell = useMemo(() => table.cell(row.key, column.id), [table, row.key, column.id]);
  const [id, step] = JSON.parse(row.key) as [string, StepId?];
  if (step !== undefined) return column.id === "name" ? <StepName step={step} /> : <Value cell={cell} templates={column.templates} none={null} />;
  if (column.id === "name") return <ViewName id={id} table={table} row={row} />;
  return <Value cell={cell} templates={column.templates} />;
};

/** A view as it is called now: its own name, or what it compares (the sheet holds its own only); a
 * toggle opening the steps of its conversions under it. */
const ViewName = ({ id, table, row }: { id: string; table: TableHandle; row: RowState }) => {
  const name = useName("views", id) ?? id;
  return (
    <span className="inline-flex items-baseline gap-1">
      {row.children > 0 && (
        <button
          type="button"
          className="w-4 border-0 bg-transparent p-0 text-muted hover:text-ink"
          aria-expanded={row.expanded}
          aria-description={row.expanded ? "Hide the steps of its conversions" : "Show the steps of its conversions"}
          onClick={() => table.toggleExpanded(row.key)}
        >
          {row.expanded ? "▾" : "▸"}
        </button>
      )}
      {name}
    </span>
  );
};

/** A step of the conversions, under its view: its name, ⓘ for what it does. */
const StepName = ({ step }: { step: StepId }) => {
  const told = doc(step);
  const { button, about } = useAbout(told, told.title);
  return (
    <span className="flex flex-col pl-5 font-normal">
      <span>
        {told.title}
        {button}
      </span>
      {about}
    </span>
  );
};
