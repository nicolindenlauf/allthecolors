/** The controls of text: one line (filling its line of the setting's row), several, a formula's or a
 * function's (monospaced, coloured by nothing), and rules as JSON, each across a line of its own. Each
 * is entered once it rests, or as it is left. */
import { useEffect, useRef, useState } from "react";
import { FIELD, NOTICE, NOTICE_TEXT } from "../look.ts";
import type { ControlProps } from "./control.ts";

/** Text kept as typed, entered once it rests (or on leaving the field). */
const useDraft = (value: unknown, enter: (value: string) => void, wait: number) => {
  const entered = typeof value === "string" ? value : "";
  const [draft, setDraft] = useState(entered);
  const timer = useRef<number | null>(null);
  useEffect(() => setDraft(entered), [entered]);
  const flush = (text: string) => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    if (text !== entered) enter(text);
  };
  return {
    value: draft,
    onChange: (event: { target: { value: string } }) => {
      const text = event.target.value;
      setDraft(text);
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = window.setTimeout(() => flush(text), wait);
    },
    onBlur: (event: { target: { value: string } }) => flush(event.target.value),
  };
};

export const TextControl = ({ label, value, enter }: ControlProps<"text">) => <input className={FIELD} aria-label={label} {...useDraft(value, enter, 500)} />;

export const LinesControl = ({ label, value, enter }: ControlProps<"lines">) => {
  const draft = useDraft(value, enter, 700);
  return (
    <textarea
      className="w-full"
      aria-label={label}
      rows={Math.min(8, Math.max(2, Math.ceil(draft.value.length / 60), draft.value.split("\n").length))}
      {...draft}
    />
  );
};

export const CodeControl = ({ label, value, enter }: ControlProps<"formula" | "definition">) => {
  const draft = useDraft(value, enter, 700);
  return (
    <textarea
      className="w-full resize-y px-2 py-1.5 font-mono text-[12.5px]"
      aria-label={label}
      spellCheck={false}
      rows={Math.min(16, Math.max(3, draft.value.split("\n").length + 1))}
      {...draft}
    />
  );
};

/** Rules as a file writes them: JSON, a rule a line. */
const rulesText = (value: unknown) =>
  Array.isArray(value) && value.length > 0 ? `[\n${value.map((rule) => `  ${JSON.stringify(rule)}`).join(",\n")}\n]` : "[]";

/** Rules of the encodings' kind (a generator's), as JSON: entered once it rests and parses, what isn't
 * JSON said under it and kept as typed. Rules the setting doesn't take, it says (setting.tsx). */
export const RulesControl = ({ label, value, enter }: ControlProps<"rules">) => {
  const [error, setError] = useState<string | null>(null);
  const draft = useDraft(
    rulesText(value),
    (typed) => {
      try {
        const parsed: unknown = JSON.parse(typed);
        setError(null);
        enter(parsed);
      } catch (e) {
        setError((e as Error).message);
      }
    },
    700,
  );
  return (
    <span className="flex w-full flex-col gap-1">
      <textarea
        className="w-full resize-y px-2 py-1.5 font-mono text-[12.5px]"
        aria-label={label}
        aria-invalid={error !== null}
        spellCheck={false}
        rows={Math.min(12, Math.max(2, draft.value.split("\n").length + 1))}
        {...draft}
      />
      {error !== null && <small className={`${NOTICE_TEXT} ${NOTICE.invalid}`}>Not JSON: {error}</small>}
    </span>
  );
};
