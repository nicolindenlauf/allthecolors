/**
 * A setting, wherever one is drawn (an item's widget, a view's card, the stages table): its control,
 * by its type, its value as it is on hover; under it, what the rest of its item says of it (greyed
 * where it doesn't apply, and why; what locks it; what rule it breaks: nothing is refused or hidden),
 * Where it may be left unset, a button leaves it so (what that means, its ⓘ says):
 * the control is then struck through, not in effect, showing its own value, kept and ignored where the
 * form keeps it, else what stands in for it; a note under it says what is taken. The button again, or
 * a change, gives it a value of its own: the one shown. Its control's field fills its line (look.ts
 * FIELD), the button at the end of it; a slider or a text of several lines across a line of its own.
 */
import type { CellHandle } from "@nico.lindenlauf/corollary";
import { useHandle } from "@nico.lindenlauf/corollary/react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { adviceOf, type Notice } from "../../library/advice.ts";
import { at, type FamilyId, type Setting, type ValueType } from "../../library/schema.ts";
import { isIgnorable, linkOf, problemOf, type ItemCite, type ItemRule } from "../../library/values.ts";
import { numbersText, seedValueOf, shownNumber } from "../../science/colour.ts";
import { measuredWords } from "../../science/encodings/index.ts";
import { SourceLinks } from "../entry.tsx";
import { useLibraryOf, useName } from "../kept.ts";
import { NOTICE, NOTICE_TEXT } from "../look.ts";
import { rawText } from "../raw.ts";
import { useTitle, useWords } from "../words.ts";
import { OPTION_MARKS } from "./choice.tsx";
import { controlOf } from "./controls.tsx";
import { useForm } from "./form.tsx";

export const Notices = ({ items }: { items: readonly Notice[] }) =>
  items.length === 0 ? null : (
    <span className="flex max-w-[34em] flex-col gap-px">
      {items.map(({ level, text, cite }) => (
        <span key={text} className="flex flex-col">
          <small className={`${NOTICE_TEXT} ${NOTICE[level]}`}>{text}</small>
          <SourceLinks sources={cite?.map(linkOf)} className={NOTICE_TEXT} />
        </span>
      ))}
    </span>
  );

/** A value in words; an item of the library as it is called now. */
const ValueText = ({ type, value }: { type: ValueType; value: unknown }): ReactNode => {
  const words = useWords();
  const name = useName(type.is === "item" ? type.family : undefined, String(value));
  switch (type.is) {
    case "number":
      return `${shownNumber(Number(value))}${type.unit === undefined ? "" : ` ${type.unit}`}`;
    case "choice": {
      const option = type.options.find(({ id }) => id === value);
      return option === undefined ? (type.measured !== undefined && measuredWords(value)) || String(value) : words.of(option.name);
    }
    case "item":
      return name ?? String(value);
    case "seed": {
      const coords = seedValueOf(value);
      return coords === null ? "no numbers" : numbersText(coords);
    }
    case "curve":
      return Array.isArray(value) ? `a curve of ${value.length} points` : "";
    case "sources":
      return <SourceLinks sources={(value as ItemCite[]).map(linkOf)} />;
    case "rules":
      return Array.isArray(value) && value.length > 0 ? (value as ItemRule[]).map((rule) => words.say(rule.reason)).join("; ") : "none";
    default:
      return String(value);
  }
};

const NO_FAMILIES: readonly FamilyId[] = [];
const NO_CELL = { status: "none" } as const;
const NO_HANDLE = { get: () => NO_CELL, subscribe: () => () => {} };
/** What the sheet works out for the setting drawn (its cell's value); undefined where it doesn't, or hasn't yet. */
const useCalculated = (cell: CellHandle | undefined): unknown => {
  const state = useHandle((cell ?? NO_HANDLE) as CellHandle);
  return state.status === "ready" ? (state.value ?? undefined) : undefined;
};

/** `cell`: where the sheet calculates it (an item's widget's entry, see EditorState.cell), for what stands in while it is unset. */
export const SettingControl = ({ setting, path, cell }: { setting: Setting; path: string; cell?: CellHandle }) => {
  const form = useForm();
  const words = useWords();
  const title = useTitle({ title: setting.name.standard, terms: setting.name });
  const library = useLibraryOf(form.halts?.reads ?? NO_FAMILIES);
  const id = form.of?.id ?? null;
  const advice = useMemo(
    () => adviceOf(setting, path, form.item, words, form.halts && { halts: form.halts, library, id }),
    [setting, path, form.item, words, form.halts, library, id],
  );
  const calculated = useCalculated(cell);

  const { type, unset: whenUnset } = setting;
  const own = at(form.item, path) ?? null;
  const unset = own === null;
  // Its own value, kept in place while it is left unset, where the form keeps it.
  const kept = form.kept === undefined ? undefined : at(form.kept, path);
  const ignored = isIgnorable(kept) && kept.ignored && kept.value !== null ? kept.value : undefined;
  const standIn = advice.standIn ?? calculated;
  // What was typed that the setting doesn't take: said until it holds another value.
  const [refused, setRefused] = useState<string | null>(null);
  useEffect(() => setRefused(null), [own]);
  const enter = (value: unknown) => {
    const problem = value === null ? null : problemOf(type, value);
    setRefused(problem);
    if (problem === null) form.write(advice.changes(value));
  };

  /** Leaves it unset, and what moves with that (an encoding's locks), keeping its own value in place,
   * ignored, where the form keeps it. */
  const leave = () => {
    const [[itself], ...moved] = advice.changes(null);
    form.write([[itself, form.kept === undefined ? null : { value: own, ignored: true }], ...moved]);
  };
  /** Gives it a value of its own: the one it kept, else the one standing in. */
  const takeBack = () => enter(ignored !== undefined ? ignored : standIn);

  const Control = controlOf(type.is);
  const shown = ignored !== undefined ? ignored : unset ? standIn : own;
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      {/* Greyed where it doesn't apply; struck through while it is unset. */}
      <span className={`flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 ${advice.applies ? "" : "opacity-50"}`}>
        <span
          className={`contents ${unset ? "[&_:is(input,select,textarea)]:line-through *:opacity-60" : ""}`}
          aria-description={rawText(ignored === undefined ? shown : kept)}
        >
          <Control
            type={type}
            label={form.label === undefined ? title : `${form.label}: ${title}`}
            value={shown}
            options={advice.options}
            taken={advice.taken}
            enter={enter}
          />
        </span>
        {whenUnset !== undefined && (
          <button
            type="button"
            className="shrink-0 rounded-full px-2 py-0 text-xs text-muted aria-pressed:border-arrow aria-pressed:bg-arrow/15 aria-pressed:text-ink"
            aria-pressed={unset}
            disabled={unset && ignored === undefined && standIn === undefined}
            aria-description={
              unset
                ? ignored === undefined
                  ? "Give it a value of its own: the one standing in"
                  : "Take its own value back"
                : form.kept === undefined
                  ? `Leave it ${whenUnset.label}`
                  : `Leave it ${whenUnset.label}, its own value kept, ignored`
            }
            onClick={unset ? takeBack : leave}
          >
            {whenUnset.label}
            {OPTION_MARKS[advice.options.get("")?.status ?? "ok"]}
          </button>
        )}
      </span>
      {refused !== null && <Notices items={[{ level: "invalid", text: `Not taken: ${refused}` }]} />}
      <Notices items={advice.notices} />
      {unset && standIn !== undefined && (
        <small className="max-w-[34em] text-xs/snug text-muted">
          Taken as <ValueText type={type} value={standIn} /> ({whenUnset?.label})
        </small>
      )}
    </span>
  );
};

/** A setting's value to read. */
export const SettingText = ({ setting, value }: { setting: Setting; value: unknown }) =>
  value === null || value === undefined ? (
    <span className="text-muted">{setting.unset?.label ?? "—"}</span>
  ) : (
    <span>
      <ValueText type={setting.type} value={value} />
    </span>
  );
