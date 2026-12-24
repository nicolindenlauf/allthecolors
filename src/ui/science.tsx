/**
 * The science the app is made of, as everything made after a source says it (science/cited.ts): its
 * concepts, the fields of an encoding, every building block by kind, the conversions and their steps,
 * the app's own methods and the terminologies, each with what it is and the sources it was made from
 * (and what is still to be checked against them); then every source, with what cites it. Nothing in it
 * is written by hand: a new block is listed with its file, a method where it is declared.
 */
import type { Described } from "../science/described.ts";
import { CITED, SECTIONS, toCheckIn, type Section } from "../science/cited.ts";
import { linkOf } from "../library/values.ts";
import { SOURCES, type SourceKey } from "../science/sources.ts";
import { Citations, goTo, SourceLinks, sourceAnchor } from "./entry.tsx";
import { capital } from "../science/encodings/index.ts";
import { useWords } from "./words.ts";

/** Where an item is listed, to link to. */
const anchorOf = (section: Section, item: Described) => `cited-${section.id}-${item.id}`;

/** An item: its name (a function by its call), what it is, its sources, and what is still to be checked
 * in them and in what its rules cite. In full where it is listed (`anchored`); anywhere else (the
 * library's list of the functions formulas call) as references to the sources there. */
const Item = ({ section, item, anchored }: { section: Section; item: Described; anchored: boolean }) => {
  const words = useWords();
  const args = (item as { args?: string[] }).args;
  const toCheck = toCheckIn(item).map(linkOf);
  const Cited = anchored ? Citations : SourceLinks;
  return (
    <div id={anchored ? anchorOf(section, item) : undefined} className="flex scroll-mt-16 flex-col gap-0.5 rounded-md p-1">
      <dt className="font-semibold">{args === undefined ? capital(words.of(item.name)) : <code>{`${item.id}(${args.join(", ")})`}</code>}</dt>
      <dd className="text-muted">{words.say(item.definition)}</dd>
      <dd>
        <Cited sources={item.cite.map(linkOf)} />
      </dd>
      {toCheck.length > 0 && (
        <dd className="flex flex-col text-xs">
          <span className="text-muted">To check in what its rules cite:</span>
          <Cited sources={toCheck} />
        </dd>
      )}
    </div>
  );
};

/** A section's items, in columns; `anchored` where the sources link to them (once on the page). */
export const ItemList = ({ section, anchored = false }: { section: Section; anchored?: boolean }) => (
  <dl className="grid grid-cols-[repeat(auto-fill,minmax(20rem,1fr))] gap-x-5 gap-y-1">
    {section.items.map((item) => (
      <Item key={item.id} section={section} item={item} anchored={anchored} />
    ))}
  </dl>
);

const SOURCE_ORDER = (a: SourceKey, b: SourceKey) => SOURCES[a].title.localeCompare(SOURCES[b].title);

/** Every source cited, each with what cites it (linked to where that is listed): where a reference to
 * it elsewhere on the page goes (ui/entry.tsx). */
const CitedSources = () => {
  const words = useWords();
  return (
    <ul className="columns-[3_22rem] gap-x-6">
      {[...CITED.keys()].sort(SOURCE_ORDER).map((source) => (
        <li key={source} id={sourceAnchor(source)} className="mb-1.5 scroll-mt-16 break-inside-avoid rounded-md">
          <a href={SOURCES[source].href} target="_blank" rel="noreferrer">
            {SOURCES[source].title}
          </a>
          <span className="block text-xs text-muted">
            {CITED.get(source)!.map(({ section, item }, i) => (
              <span key={anchorOf(section, item)}>
                {i > 0 && ", "}
                <a href={`#${anchorOf(section, item)}`} className="text-muted" onClick={() => goTo(anchorOf(section, item))}>
                  {capital(words.of(item.name))}
                </a>
              </span>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
};

export const Science = () => {
  const words = useWords();
  return (
    <div className="flex flex-col gap-2">
      {SECTIONS.map((section) => (
        <details key={section.id} open>
          <summary className="mb-1 font-semibold">
            {capital(words.of(section.title))} <span className="font-normal text-muted">{section.items.length}</span>
          </summary>
          <ItemList section={section} anchored />
        </details>
      ))}
      <details open>
        <summary className="mb-1 font-semibold">
          Sources <span className="font-normal text-muted">{CITED.size}, each with what cites it</span>
        </summary>
        <CitedSources />
      </details>
    </div>
  );
};
