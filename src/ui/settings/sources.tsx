/** The control of an item's sources: each as its link, with where in it, taken out with ×; added from
 * those the app cites, or one of its own (a title and its web address). */
import { useState } from "react";
import { linkOf, problemOf, type ItemCite } from "../../library/values.ts";
import { SOURCES } from "../../science/sources.ts";
import { Citation } from "../entry.tsx";
import { NOTICE, NOTICE_TEXT } from "../look.ts";
import type { ControlProps } from "./control.ts";

const KNOWN = Object.entries(SOURCES).sort(([, a], [, b]) => a.title.localeCompare(b.title));
/** Adding one of its own, in the list of those the app cites. */
const OWN = "own";

export const SourcesControl = ({ type, label, value, enter }: ControlProps<"sources">) => {
  const cites = (Array.isArray(value) ? value : []) as ItemCite[];
  const [own, setOwn] = useState<{ title: string; url: string } | null>(null);
  const made = own === null ? null : { title: own.title.trim(), ...(own.url.trim() === "" ? {} : { url: own.url.trim() }) };
  const problem = made === null ? null : problemOf(type, [made]);
  return (
    <span className="flex min-w-0 flex-col items-start gap-1">
      {cites.length > 0 && (
        <ul className="flex flex-col gap-0.5">
          {cites.map((cite, i) => {
            const link = linkOf(cite);
            return (
              <li key={`${i}-${link.title}`} className="flex flex-wrap items-baseline">
                <Citation link={link}>
                  <button
                    type="button"
                    className="px-1.5 py-0 text-xs leading-none"
                    aria-label={`${label}: take out ${link.title}`}
                    aria-description="Take it out"
                    onClick={() => enter(cites.filter((_, k) => k !== i))}
                  >
                    ×
                  </button>
                </Citation>
              </li>
            );
          })}
        </ul>
      )}
      <select
        className="max-w-full"
        aria-label={`${label}: add one`}
        value=""
        onChange={(e) => (e.target.value === OWN ? setOwn({ title: "", url: "" }) : e.target.value !== "" && enter([...cites, { source: e.target.value }]))}
      >
        <option value="">+ a source…</option>
        <option value={OWN}>One of your own</option>
        {KNOWN.map(([id, { title }]) => (
          <option key={id} value={id}>
            {title}
          </option>
        ))}
      </select>
      {own !== null && (
        <form
          className="flex flex-wrap gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            if (problem !== null) return;
            enter([...cites, made]);
            setOwn(null);
          }}
        >
          <input aria-label={`${label}: title`} placeholder="Title" value={own.title} onChange={(e) => setOwn({ ...own, title: e.target.value })} />
          <input aria-label={`${label}: web address`} placeholder="https://…" value={own.url} onChange={(e) => setOwn({ ...own, url: e.target.value })} />
          <button type="submit" disabled={problem !== null} aria-description="Add it to its sources">
            Add
          </button>
          <button type="button" onClick={() => setOwn(null)}>
            Cancel
          </button>
          {problem !== null && <small className={`basis-full ${NOTICE_TEXT} ${NOTICE.invalid}`}>{problem}</small>}
        </form>
      )}
    </span>
  );
};
