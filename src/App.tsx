/**
 * The page: a bar (whether the screen shows HDR; the terminology; how far arrows reach; undo; what is
 * being calculated), your display, which every colour is drawn for, and the conversion into it, beside
 * it export and import, the comparison cards, the stages of every view, the library (pipelines, generators, functions,
 * encodings, diagrams: a widget each) and the science, with corollary's dependency arrows around it
 * all.
 */
import { slotsOf, type SheetHandle, type SheetSettings } from "@nico.lindenlauf/corollary";
import { LINKS_DEFAULTS, SheetLinks, useHandle, useLinkHolds, useLinkScrollArea, useLinkTarget, useSheet, type Target } from "@nico.lindenlauf/corollary/react";
import { tare } from "@nico.lindenlauf/tare";
import { useCanRedo, useCanUndo, useRead } from "@nico.lindenlauf/tare/react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { byName, definitionOf } from "./library/families.ts";
import { familyScope, itemScope, LIBRARY_SCOPE } from "./library/paths.ts";
import { FAMILIES, type FamilyId, type Setting } from "./library/schema.ts";
import { addItem, duplicateItem, libraryNow, nameNow, removeItem } from "./library/store.ts";
import { same } from "./library/values.ts";
import { doc, widgetIdOf } from "./sheet/refs.ts";
import { keptSheet, LINK_DEPTH, TERMINOLOGY, TOP_OPEN } from "./sheet/settings.ts";
import { madeSheet, SHEET_ID } from "./sheet/sheet.ts";
import { structureOf, type Structure } from "./sheet/structure.ts";
import { VIEWS_TABLE } from "./sheet/views.ts";
import { DISPLAY_WIDGET } from "./sheet/widgets.ts";
import { TERMINOLOGIES, TERMINOLOGY as TERMINOLOGY_NAMES, type Terminology } from "./science/encodings/index.ts";
import { engine } from "./ui/engine.ts";
import { useAbout } from "./ui/entry.tsx";
import { FunctionsFoot } from "./ui/functions.tsx";
import { ExportImport } from "./ui/json.tsx";
import { useFamily, useItem, useMade, useName } from "./ui/kept.ts";
import { CardHead, Changed, keepRightClick, NameField, OpenButton, resetOnRightClick, TITLE_INPUT } from "./ui/library.tsx";
import { CARD_TITLE, CLOSED_CARD, NOTICE, NOTICE_TEXT, toldClass } from "./ui/look.ts";
import { Science } from "./ui/science.tsx";
import { CANVAS_HDR, HDR_CANVASES } from "./ui/hdr.tsx";
import { HDR_CSS, HDR_FUNCTIONS, useDisplay } from "./ui/display.tsx";
import { rawText } from "./ui/raw.ts";
import { CompareCards, Removed, StagesTable } from "./ui/views.tsx";
import { onReset, WidgetCard } from "./ui/widget.tsx";

const width = () => ({ start: 150, min: 80 });
const observations = (() => {
  const value = { list: ["now"], current: "now", measured: null };
  return { get: () => value, subscribe: () => () => {} };
})();

/** What the sheet is built from, of the whole library: the same object while that stays the same, so
 * the page as a whole renders again only as the sheet is built anew. */
const structureNow = (() => {
  let last: Structure | null = null;
  return (): Structure => {
    const now = structureOf(libraryNow());
    return last !== null && same(last, now) ? last : (last = now);
  };
})();

/** The sheet's settings for a structure: its layout declared in tare, its inputs the library's. */
const keptFor = (structure: Structure) => {
  const sheet = madeSheet(structure);
  const defaults: SheetSettings = engine.defaultsOf(sheet);
  return { structure, options: { ...keptSheet(defaults, sheet), observations, width } };
};

/** The sheet's structure and its settings, together. A new structure (an item added, a seed declared)
 * declares its settings after the render (declaring tells tare's readers, e.g. the bar's undo, which
 * can't change while another component renders); until then the last one stays. */
const useKept = (structure: Structure) => {
  const [kept, setKept] = useState(() => keptFor(structure));
  useEffect(() => {
    if (kept.structure !== structure) setKept(keptFor(structure));
  }, [kept, structure]);
  return kept;
};

export const App = () => {
  const { structure, options } = useKept(useMade([LIBRARY_SCOPE], structureNow));
  // The sheet drawn stays until the one replacing it has opened: it draws the structure it was opened with.
  const sheet = useSheet(engine, SHEET_ID, structure, options);
  return (
    <>
      <Bar sheet={sheet} />
      {sheet === null ? <p className="px-5 py-10">Opening the sheet…</p> : <Page sheet={sheet} structure={sheet.params as Structure} />}
    </>
  );
};

// ─────────────────────────────────────────────────────────────── the bar

const useHdrScreen = () => {
  const [hdr, setHdr] = useState(() => matchMedia("(dynamic-range: high)").matches);
  useEffect(() => {
    // Chromium reports HDR a moment after load: follow it.
    const query = matchMedia("(dynamic-range: high)");
    const change = () => setHdr(query.matches);
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
  return hdr;
};

const Bar = ({ sheet }: { sheet: SheetHandle | null }) => {
  const { invalid } = useDisplay();
  const terminology = useRead(TERMINOLOGY);
  const depth = useRead(LINK_DEPTH);
  const canvases = HDR_CANVASES;
  const hdr = useHdrScreen();
  const screen = useAbout(doc("screen"), "Screen");
  const words = useAbout({ ...doc("words"), setting: WORDS }, "Words");
  const reach = useAbout(doc("arrowsReach"), "Arrows reach");
  return (
    <header id="bar" className="sticky top-0 z-50 flex flex-wrap items-center gap-x-4.5 gap-y-2 border-b border-line bg-bg/90 px-5 py-2 backdrop-blur-sm">
      <h1 className="text-lg font-semibold tracking-tight">All the colours</h1>
      <span
        className={`rounded-full border border-current px-2 py-0.5 text-xs ${hdr && canvases ? "text-ok" : "text-near"}`}
        aria-description={rawText({ dynamicRangeHigh: hdr, CANVAS_HDR, HDR_CANVASES, HDR_CSS, HDR_FUNCTIONS })}
      >
        {hdr ? "HDR screen" : "SDR screen"} ·{" "}
        {canvases ? "HDR canvases" : `no HDR canvases: CSS ${HDR_CSS ? HDR_FUNCTIONS.join(", ") : "xyz-d65"}, up to SDR white`}
      </span>
      {screen.button}
      {invalid !== null && (
        <small className={`${NOTICE_TEXT} ${NOTICE.invalid}`}>⚠ Your display isn't valid, so nothing is drawn until it is resolved: {invalid}</small>
      )}
      <label className={BAR_LABEL} onContextMenu={onReset(() => tare.reset(TERMINOLOGY))}>
        Words
        <select value={terminology} onChange={(e) => tare.write(TERMINOLOGY, e.target.value as Terminology)}>
          {TERMINOLOGIES.map((t) => (
            <option key={t} value={t}>
              {TERMINOLOGY_NAMES[t].name}
            </option>
          ))}
        </select>
      </label>
      {words.button}
      <label className={BAR_LABEL} onContextMenu={onReset(() => tare.reset(LINK_DEPTH))}>
        Arrows reach
        <select value={depth} onChange={(e) => tare.write(LINK_DEPTH, Number(e.target.value))}>
          <option value={1}>1 step</option>
          <option value={2}>2 steps</option>
          <option value={99}>all the way</option>
        </select>
      </label>
      {reach.button}
      <UndoRedo />
      {sheet && <Activity sheet={sheet} />}
      {screen.about}
      {words.about}
      {reach.about}
    </header>
  );
};

const BAR_LABEL = "flex items-center gap-1.5";
/** The words as a choice, for its ⓘ: what each terminology is. */
const WORDS: Setting = {
  id: "words",
  name: { standard: "Words" },
  type: {
    is: "choice",
    options: TERMINOLOGIES.map((t) => ({ id: t, name: { standard: TERMINOLOGY_NAMES[t].name }, definition: TERMINOLOGY_NAMES[t].definition })),
  },
};

/** Of everything kept: the library, your display, the layout. */
const EVERYTHING = "";
const UndoRedo = () => {
  const canUndo = useCanUndo(EVERYTHING);
  const canRedo = useCanRedo(EVERYTHING);
  return (
    <span className="flex gap-1">
      <button type="button" disabled={!canUndo} onClick={() => tare.undo(EVERYTHING)}>
        Undo
      </button>
      <button type="button" disabled={!canRedo} onClick={() => tare.redo(EVERYTHING)}>
        Redo
      </button>
    </span>
  );
};

const Activity = ({ sheet }: { sheet: SheetHandle }) => {
  const { activity } = useHandle(sheet);
  return <span className="ml-auto text-muted">{activity.calculating ? "Calculating…" : "Up to date"}</span>;
};

// ─────────────────────────────────────────────────────────────── the page

/** A section's heading, and what it says of itself under it. */
const H2 = "mb-1 flex items-center text-[15px] tracking-[0.08em] text-muted uppercase";
const LEDE = "mb-3 max-w-[110ch] text-muted";

const Page = ({ sheet, structure }: { sheet: SheetHandle; structure: Structure }) => (
  <Links sheet={sheet}>
    <main className="flex flex-col gap-8 px-5 pt-4 pb-16">
      <Top sheet={sheet} />
      <section>
        <h2 className={H2} onContextMenu={resetOnRightClick(familyScope("views"))}>
          Compare
          <Changed path={familyScope("views")} />
        </h2>
        <p className={LEDE}>
          Each view runs a generator through a pipeline to an output encoding. The swatches and diagrams are its output, drawn as your display can show it (in
          HDR canvases, as its PQ signal); ΔE ITP compares what the working palette asked for with the output. Each view is in a slot, numbered from 0: its id
          in a library file, so a file says where each of its views lands. + adds one in the first empty slot; ◂ ▸ move one into the slot beside it. Right-click
          this heading for the views as they come.
        </p>
        <CompareCards table={sheet.table(VIEWS_TABLE)} sheet={sheet} />
      </section>
      <section>
        <StagesTable table={sheet.table(VIEWS_TABLE)} />
      </section>
      <section>
        <h2 className={H2} onContextMenu={resetOnRightClick(LIBRARY_SCOPE)}>
          Library
          <Changed path={LIBRARY_SCOPE} />
        </h2>
        <p className={LEDE}>
          Everything here can be changed; what it comes as is its default. Right-click a value to reset it, a heading for its group, a name for the whole item,
          a family's title for the family (Shift + right-click: the browser's menu). A dot marks what differs from its default. + adds one (the first of its
          column, as it comes); a copy takes the defaults of what it was copied from; resetting either takes it out again. An item without a name is named by
          its values.
        </p>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(380px,1fr))] items-start gap-x-5 gap-y-3.5">
          {SHOWN.map((family) => (
            <FamilyList key={family} family={family} ids={structure[family].map(({ id }) => id)} sheet={sheet}>
              {family === "functions" && <FunctionsFoot sheet={sheet} />}
            </FamilyList>
          ))}
        </div>
      </section>
      <section>
        <h2 className={H2}>Science</h2>
        <p className={LEDE}>
          What the app is made of: its concepts, the fields of an encoding, every building block, the conversions, its own methods and the terminologies, each
          with what it is and the sources it was made from, as it says itself; then every source, with what cites it. Resolve's own DRTs (DaVinci, Luminance
          Mapping, Saturation Preserving) are unpublished, so the tone mappings here are BT.2408's EETF and ACES 2.0. Encodings are entered by hand (your
          display's too): nothing is read from the system, and the swatches can show only what this browser and display show.
        </p>
        <Science />
      </section>
    </main>
  </Links>
);

/** Your display and export and import, side by side, half each, as high as each other, open or closed
 * together: open, your display's widget's card; closed, each its header alone, as a library item's. */
const Top = ({ sheet }: { sheet: SheetHandle }) => {
  const open = useRead(TOP_OPEN);
  const toggle = () => tare.write(TOP_OPEN, !open);
  const buttons = <OpenButton open={open} onClick={toggle} does={BOTH} />;
  const head = { name: <h3 className={CARD_TITLE}>Your display</h3>, buttons };
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(380px,1fr))] gap-3.5">
      {open ? (
        <WidgetCard widget={sheet.widget(DISPLAY_WIDGET)} {...head} />
      ) : (
        <ClosedItem sheet={sheet} widget={DISPLAY_WIDGET} onClick={toggle} aria-description={BOTH.closed} {...head} />
      )}
      <ExportImport open={open} onClick={toggle} buttons={buttons} does={BOTH.closed} />
    </div>
  );
};
const BOTH = { open: "Close both: your display and export and import", closed: "Open both: your display and export and import" };

/** The families in the library's columns: views are the cards above. */
const SHOWN = FAMILIES.filter((family) => family !== "views");

const FamilyList = ({ family, ids, sheet, children }: { family: FamilyId; ids: string[]; sheet: SheetHandle; children?: ReactNode }) => {
  const [open, setOpen] = useState<string | null>(null);
  const { there } = useFamily(family);
  const { title, singular, byName: sorted, fresh } = definitionOf(family);
  // Those the sheet has (ids), in their order, or by what they are called now.
  const listed = useMemo(() => {
    if (!sorted) return ids;
    const names = new Map(there.map(({ id, name }) => [id, name]));
    return byName(ids.map((id) => ({ id, name: names.get(id) ?? id }))).map(({ id }) => id);
  }, [sorted, ids, there]);
  const scrolls = useLinkScrollArea();
  return (
    <div className="@container min-w-0">
      <h3 className="mb-1.5 flex items-center font-semibold" onContextMenu={resetOnRightClick(familyScope(family))}>
        {title}
        <Changed path={familyScope(family)} />
        <button
          type="button"
          className="ml-auto px-2.5 py-0 text-base leading-5.5"
          aria-label={`Add to ${title}`}
          aria-description={
            fresh === undefined
              ? `Add one, last: the first ${singular} as it comes, unnamed (its values name it), opened to change`
              : `Add one, last: a new ${singular}, opened to change`
          }
          onClick={() => setOpen(addItem(family))}
          onContextMenu={keepRightClick}
        >
          +
        </button>
      </h3>
      {/* A long one scrolls, its bar in the middle of the gap (20px) beside the column: its items as wide as without (cqw). */}
      <ul {...scrolls} className="-mr-[13px] flex max-h-[70vh] flex-col gap-1 overflow-x-hidden overflow-y-auto">
        {listed.map((id) => (
          <LibraryItem key={id} family={family} id={id} sheet={sheet} open={open === id} setOpen={setOpen} />
        ))}
      </ul>
      <Removed family={family} />
      {children}
    </div>
  );
};

/** An item: its header as a view card's (its name, editable; the dot; open or close, copy, remove),
 * closed its header alone (see ClosedItem), open its widget's card. Right-click on it resets all of it
 * (one copied, that takes it out). */
const LibraryItem = ({
  family,
  id,
  sheet,
  open,
  setOpen,
}: {
  family: FamilyId;
  id: string;
  sheet: SheetHandle;
  open: boolean;
  setOpen: (id: string | null) => void;
}) => {
  const item = useItem(family, id)?.value as { note?: string } | undefined;
  const name = useName(family, id) ?? id;
  const widget = widgetIdOf(family, id);
  const { singular } = definitionOf(family);
  const field = <NameField family={family} id={id} label={`The ${singular}'s name`} className={`${TITLE_INPUT} font-medium`} />;
  // Opened out of its list's sight (one added, or moved as another closed): the list scrolls to it.
  const place = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => {
    const list = place.current?.parentElement;
    if (!open || !list) return;
    const from = place.current!.getBoundingClientRect().top - list.getBoundingClientRect().top;
    const header = place.current!.querySelector("header")!.offsetHeight;
    if (from < 0 || from + header > list.clientHeight) list.scrollTop += from;
  }, [open]);
  if (item === undefined) return null;
  const buttons = (
    <>
      <OpenButton open={open} onClick={() => setOpen(open ? null : id)} />
      <button type="button" aria-description="Add a copy, to change: its defaults are this one's" onClick={() => setOpen(duplicateItem(family, id))}>
        ⧉
      </button>
      <button
        type="button"
        aria-description="Remove it (undo brings it back; a default one is listed as removed)"
        onClick={() => {
          removeItem(family, id);
          if (open) setOpen(null);
        }}
      >
        🗑
      </button>
    </>
  );
  return (
    <li ref={place} className={`w-[100cqw] ${open ? "mb-2" : ""}`}>
      {open ? (
        <WidgetCard widget={sheet.widget(widget)} name={field} label={name} note={item.note} buttons={buttons} />
      ) : (
        <ClosedItem sheet={sheet} widget={widget} onClick={() => setOpen(id)} changed={itemScope(family, id)} name={field} buttons={buttons} />
      )}
    </li>
  );
};

/** A closed item's header: hovered, the item's arrows, as its open card's header shows them; they and
 * its entries' end here, as it holds them while they are out of sight. */
const ClosedItem = ({
  sheet,
  widget,
  ...head
}: {
  sheet: SheetHandle;
  widget: string;
  onClick: () => void;
  /** What clicking it does, where that is more than opening it. */
  "aria-description"?: string;
  changed?: string;
  name: ReactNode;
  buttons: ReactNode;
}) => {
  const def = useHandle(sheet, (state) => state.def);
  const targets = useMemo(() => {
    const item = def.widgets.find((w) => w.id === widget);
    return item ? [{ in: "widget" as const, item: widget }, ...slotsOf(item).map((slot) => ({ in: "widget" as const, item: widget, entry: slot.id }))] : [];
  }, [def, widget]);
  const holds = useLinkHolds(targets);
  const target = useLinkTarget({ in: "widget", item: widget });
  return (
    <CardHead
      {...holds.props}
      {...target.props}
      aria-description="Open it"
      {...head}
      className={`${CLOSED_CARD} ${toldClass({ shown: target.shown || holds.shown, related: target.related ?? holds.related })}`}
    />
  );
};

// ─────────────────────────────────────────────────────────────── the arrows

const insets = () => ({ top: document.getElementById("bar")?.getBoundingClientRect().bottom ?? 0, right: 0, bottom: 0, left: 0 });
/** Arrows show on hover only: nothing keeps them, and focus (a field typed into) doesn't show them. */
const SHOWN_BY = { hover: true, focus: false, keep: "one" } as const;
const LOOK = {
  ...LINKS_DEFAULTS.look,
  color: { value: "var(--color-arrow)", overTime: "var(--color-arrow-time)" },
  anchor: { ...LINKS_DEFAULTS.look.anchor, fill: "var(--color-bg)", rim: { width: 1.5, color: "var(--color-arrow)" } },
};

const Links = ({ sheet, children }: { sheet: SheetHandle; children: ReactNode }) => {
  const def = useHandle(sheet, (state) => state.def);
  const steps = useRead(LINK_DEPTH);
  const label = useCallback(
    (target: Target) => {
      const item = target.in === "table" ? def.tables.find(({ id }) => id === target.item) : def.widgets.find(({ id }) => id === target.item);
      if (!item) return target.item;
      // A library item as it is called now (its sheet title is its name as the sheet was built).
      const of = item.meta.item;
      const title = (of && nameNow(of.family, of.id)) || item.meta.title;
      const slot = target.in === "table" ? target.column : target.entry;
      if (slot === undefined) return title;
      const meta = slotsOf(item).find(({ id }) => id === slot)?.meta;
      // A library item's column (a diagram's) as the library calls it now.
      const slotTitle = (meta?.item && nameNow(meta.item.family, meta.item.id)) || meta?.title || slot;
      return `${title}: ${slotTitle}`;
    },
    [def],
  );
  const chip = useMemo(() => ({ ...LINKS_DEFAULTS.chip, label }), [label]);
  const depth = useMemo(() => ({ dependencies: steps, dependants: steps }), [steps]);
  return (
    <SheetLinks {...LINKS_DEFAULTS} look={LOOK} sheet={sheet} chip={chip} depth={depth} shownBy={SHOWN_BY} insets={insets}>
      {children}
    </SheetLinks>
  );
};
