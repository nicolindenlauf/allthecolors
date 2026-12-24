/**
 * An entry's row, wherever an entry is drawn: its title (in the terminology chosen), the ⓘ opening
 * what it does, its value or its control, its tools. A widget's card draws its entries with it: the
 * same row each time.
 *
 * What the page says of something, it says in one of three places, each for one thing only:
 * - the ⓘ: what a value or an input does (About: in words, written out, how it is calculated, what
 *   each option and leaving it unset do, what Resolve calls it, and the sources);
 * - hovering: on a button, what it does; on a value (or an input), the value as it is under what draws
 *   it (raw.ts);
 * - anything else (its state: what locks it, why it doesn't apply, isn't drawn or failed): a note under
 *   it, always there.
 */
import type { Formula, FormulaRef, GroupMeta, SlotMeta } from "@nico.lindenlauf/corollary";
import { useState, type HTMLAttributes, type ReactNode } from "react";
import { linkOf, type ItemCite } from "../library/values.ts";
import { CITED, citeKey, DRAWN } from "../science/cited.ts";
import { SOURCES, type SourceKey } from "../science/sources.ts";
import type { Link } from "../sheet/kinds.ts";
import { Changed, resetOnRightClick } from "./library.tsx";
import { Tex } from "./tex.tsx";
import { useTitle, useWords } from "./words.ts";

/** A citation in full: its link (its title, where it has no address) and where in the source, then,
 * each on a line of its own and in the colour of a warning, that it was checked only second-hand and
 * what is still to be checked in it. `children` go beside the link (a control's ×). Inside a flex row
 * that wraps. */
export const Citation = ({ link: { title, at, href, verify, secondHand }, children }: { link: Link; children?: ReactNode }) => {
  const text = at === undefined ? title : `${title}, ${at}`;
  return (
    <>
      <span className="inline-flex items-baseline gap-1.5">
        <span>
          {href === "" ? (
            text
          ) : (
            <a href={href} target="_blank" rel="noreferrer">
              {text}
            </a>
          )}
        </span>
        {children}
      </span>
      {secondHand && <span className="basis-full text-near">Checked only against what quotes or implements it, not against the source itself</span>}
      {verify && <span className="basis-full text-near">To check: {verify}</span>}
    </>
  );
};

/** Where a source is listed, at the foot of the page (ui/science.tsx): with what cites it, each
 * linked to where its citations are drawn in full. */
export const sourceAnchor = (source: SourceKey) => `source-${source}`;
/** Going to a place on the page, as a link there does on click: opens what it is folded away in, so
 * going there shows it, and highlights it briefly once there (again on every click). */
export const goTo = (id: string) => {
  const target = document.getElementById(id);
  if (target === null) return;
  for (let at = target.parentElement; at; at = at.parentElement) if (at instanceof HTMLDetailsElement) at.open = true;
  target.classList.remove("flash");
  // Read the layout once between, so taking the class off and on starts the highlight over.
  void target.offsetWidth;
  target.classList.add("flash");
  target.addEventListener("animationend", () => target.classList.remove("flash"), { once: true });
};

/** A citation of a source listed at the foot of the page: a reference going there, by the source's
 * short name and where in it; in the colour of a warning where something in it is still to be
 * checked (said where it is listed). */
const SourceRef = ({ link: { at, verify, secondHand }, source }: { link: Link; source: SourceKey }) => {
  const id = sourceAnchor(source);
  return (
    <a
      href={`#${id}`}
      className={verify || secondHand ? "text-near" : "text-muted"}
      aria-description="Goes to it among the sources, below"
      onClick={() => goTo(id)}
    >
      {SOURCES[source].short}
      {at === undefined ? "" : `, ${at}`} ↓
    </a>
  );
};

/** Whether a citation is told where its source is listed, so a reference there loses nothing: its source
 * is listed, and what is still to be checked in it (if anything) is drawn there too. */
const toldBelow = (link: Link): link is Link & { source: SourceKey } =>
  link.source !== undefined && CITED.has(link.source) && ((link.verify === undefined && !link.secondHand) || DRAWN.has(citeKey(link)));

/** Where a statement comes from: each citation told at the foot of the page as a reference going there
 * (where its source is listed), any other (one of your own, or one with something to check that is
 * said only here) in full. */
export const SourceLinks = ({ sources, className = "text-xs" }: { sources?: readonly Link[]; className?: string }) =>
  sources?.length ? (
    <span className={`flex flex-wrap gap-x-2.5 gap-y-0.5 ${className}`}>
      {sources.map((link) =>
        toldBelow(link) ? (
          <SourceRef key={citeKey(link)} link={link} source={link.source} />
        ) : (
          <Citation key={`${link.href} ${link.title} ${link.at}`} link={link} />
        ),
      )}
    </span>
  ) : null;

/** Citations in full, where they are listed (ui/science.tsx). */
export const Citations = ({ sources, className = "text-xs" }: { sources?: readonly Link[]; className?: string }) =>
  sources?.length ? (
    <span className={`flex flex-wrap gap-x-2.5 gap-y-0.5 ${className}`}>
      {sources.map((link) => (
        <Citation key={`${link.href} ${link.title} ${link.at}`} link={link} />
      ))}
    </span>
  ) : null;

const refText = (ref: FormulaRef): string => {
  switch (ref.of) {
    case "column":
      return `${ref.table}.${ref.column}`;
    case "widget":
      return `${ref.widget}/${ref.entries?.join(", ") ?? "*"}`;
    case "family":
      return `the ${"column" in ref.by ? ref.by.column : `${ref.by.widget}/${ref.by.entry}`} chosen: ${ref.entries?.join(", ") ?? "*"}`;
    case "data":
      return ref.sources.map(({ source, path }) => `${source} ${path.join(".")}`).join(", ");
    case "series":
      return ref.source.source;
    case "sheetData":
      return `${ref.source.source} ${ref.source.path.join(".")}`;
    case "input":
      return "what you enter";
    case "observation":
      return "the observation";
  }
};

/** How a value is calculated, as its ⓘ says: its formula's code, and what each name in it reads. */
const formulaText = ({ code, reads }: Formula) => [code, ...reads.map(({ name, ref }) => `  ${name}: ${refText(ref)}`)].join("\n");

/** What an entry (or a group of them) says it does; `formula`: how it is calculated, where it is. */
export type Told = Partial<Pick<SlotMeta, "note" | "tex" | "resolve" | "sources" | "setting">> & Pick<GroupMeta, "unset"> & { formula?: Formula };

/** What a kind of input takes, said of every input of it. */
const TAKES: Partial<Record<string, string>> = {
  seed: 'Typed: three numbers in the seeds\' encoding ("0 100 50"). Any other colour, as a seed\'s text ("oklch 0.7 0.15 30") or CSS, is taken in as the same look in it.',
};

export const hasAbout = ({ note, tex, resolve, sources, formula, setting }: Told) =>
  Boolean(note || tex || sources?.length || resolve || formula || (setting && TAKES[setting.type.is]));

/** What an entry (or a group of them) does: in words, written out, how it is calculated, what it
 * takes, what leaving it unset does, what each of its options does, what Resolve calls it, and its
 * sources. */
export const About = ({ meta: { note, tex, resolve, sources, setting, unset = setting?.unset, formula } }: { meta: Told }) => {
  const words = useWords();
  const options = setting?.type.is === "choice" ? setting.type.options.filter(({ definition }) => definition) : [];
  const takes = setting && TAKES[setting.type.is];
  return (
    // No hover of what it is in (a value's, as it is) reaches into it.
    <div className="col-span-full flex basis-full flex-col gap-1.5 rounded-md bg-panel-2 px-2.5 py-1.5 text-[13px]" aria-description="">
      {note && <p>{words.say(note)}</p>}
      {(Array.isArray(tex) ? tex : tex === undefined ? [] : [tex]).map((t) => (
        <Tex key={t} tex={t} block />
      ))}
      {formula && (
        <div>
          <b>Calculated:</b>
          <pre className="mt-0.5 overflow-auto text-xs whitespace-pre-wrap">{formulaText(formula)}</pre>
        </div>
      )}
      {takes && <p>{takes}</p>}
      {unset !== undefined && (
        <p>
          <b>Left as {unset.label}:</b> {words.say(unset.means)} <SourceLinks sources={unset.cite?.map((cite) => linkOf(cite as ItemCite))} />
        </p>
      )}
      {options.length > 0 && (
        <dl className="flex flex-col gap-1">
          {options.map(({ id, name, definition, cite }) => (
            <div key={id}>
              <dt className="font-semibold">{words.of(name)}</dt>
              <dd className="ml-3 text-muted">
                {words.say(definition!)} <SourceLinks sources={cite?.map((each) => linkOf(each as ItemCite))} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {resolve && (
        <p>
          <b>In Resolve:</b> {resolve}
        </p>
      )}
      <SourceLinks sources={sources} />
    </div>
  );
};
export const InfoButton = ({ of, open, setOpen }: { of: string; open: boolean; setOpen: (open: boolean) => void }) => (
  <button
    type="button"
    className="border-0 bg-transparent px-0.5 py-0 text-xs text-muted hover:text-ink"
    aria-expanded={open}
    aria-label={`About ${of}`}
    aria-description={open ? "Close what it does" : "What it does"}
    onClick={(e) => {
      e.stopPropagation();
      setOpen(!open);
    }}
  >
    ⓘ
  </button>
);

/** A title's ⓘ, and what it opens: `button` beside the title, `about` where it opens. */
export const useAbout = (meta: Told, title: string) => {
  const [open, setOpen] = useState(false);
  return hasAbout(meta)
    ? { button: <InfoButton of={title} open={open} setOpen={setOpen} />, about: open && <About meta={meta} /> }
    : { button: null, about: null };
};

/** An entry's row: its title beside its value where its card has the room (a container query), above
 * it where not, and always above a formula's text or one written out (`wide`). A setting's title is
 * in the colour of what you enter, a calculated one's in that of what is calculated (`formula`: how,
 * for its ⓘ). Right-click on it resets what is kept at `resetKey` (none: it is calculated), and a dot
 * by the title marks that it differs there. */
export const EntryRow = ({
  meta,
  formula,
  value,
  wide = false,
  resetKey,
  tools,
  rowProps,
  className = "",
}: {
  meta: SlotMeta;
  formula?: Formula;
  value: ReactNode;
  wide?: boolean;
  resetKey?: string;
  tools?: ReactNode;
  rowProps?: HTMLAttributes<HTMLDivElement>;
  className?: string;
}) => {
  const title = useTitle(meta);
  const { button, about } = useAbout({ ...meta, formula }, title);
  const across = wide || meta.setting?.type.is === "formula" || meta.setting?.type.is === "definition" || meta.setting?.type.is === "rules";
  // Its ⓘ (and its dot) kept on the line of its last word.
  const last = title.lastIndexOf(" ") + 1;
  return (
    <div
      {...rowProps}
      className={`group/entry grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2.5 gap-y-1 rounded-md p-1 @sm:grid-cols-[minmax(7rem,30%)_minmax(0,1fr)_auto] ${className}`}
      onContextMenu={resetOnRightClick(resetKey)}
    >
      {/* A setting's title in a control's box (its border, its padding), so it lines up with the field beside it. */}
      <span className={`col-start-1 row-start-1 ${meta.setting === undefined ? "text-fn" : "border border-transparent py-0.5 text-in"}`}>
        {title.slice(0, last)}
        <span className="whitespace-nowrap [&>button]:ml-1">
          {title.slice(last)}
          <Changed path={resetKey} />
          {button}
        </span>
      </span>
      <span className={`col-span-full row-start-2 min-w-0 ${across ? "" : "@sm:col-span-1 @sm:col-start-2 @sm:row-start-1"}`}>{value}</span>
      <span className="col-start-2 row-start-1 flex gap-0.5 justify-self-end opacity-0 group-hover/entry:opacity-100 @sm:col-start-3 [&>button]:px-1.5 [&>button]:py-0 [&>button]:text-[11px]">
        {tools}
      </span>
      {about}
    </div>
  );
};
