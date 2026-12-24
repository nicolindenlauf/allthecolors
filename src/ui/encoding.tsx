/** An encoding and a conversion, as the settings making them come out: each by name, with everything
 * that breaks the manifests' rules or is unusual in it (what stops the calculations is said so). */
import type { ReadyCell } from "@nico.lindenlauf/corollary";
import { useMemo } from "react";
import { conversionSummary, LEVEL_MARKS } from "../library/advice.ts";
import { encodingName } from "../science/colour.ts";
import { fieldOf, validate, type Encoding } from "../science/encodings/index.ts";
import { useEncodingsOf, useForm } from "./settings/form.tsx";
import { Notices } from "./settings/setting.tsx";
import { NOTICE, NOTICE_TEXT } from "./look.ts";
import { useWords } from "./words.ts";

/** An encoding: its name, and what breaks its rules (nothing reading it calculates on until that is
 * resolved) or is unusual. */
export const EncodingSummary = ({ encoding }: { encoding: Encoding }) => {
  const words = useWords();
  const { issues, valid } = useMemo(() => validate(encoding), [encoding]);
  const said = [...new Map(issues.map((issue) => [`${issue.field}|${issue.reason}`, issue])).values()];
  return (
    <span className="inline-flex flex-col gap-0.5">
      <span>{encodingName(encoding)}</span>
      {said.length === 0 && <small className="text-muted">valid</small>}
      <Notices
        items={said.map(({ level, kind, field, reason, cite }) => ({
          level,
          text: `${LEVEL_MARKS[level]}${kind === "lock" ? " 🔒" : ""} ${words.of(fieldOf(field).name)}: ${words.say(reason, encoding)}`,
          cite,
        }))}
      />
      {!valid && <small className={`${NOTICE_TEXT} ${NOTICE.invalid}`}>Not valid: what reads it calculates on once this is resolved.</small>}
    </span>
  );
};
export const EncodingCell = ({ value }: ReadyCell<"encoding">) => <EncodingSummary encoding={value} />;

/** A conversion's operators, those that apply, and what the manifests say of them. */
export const HopCell = ({ def, value }: ReadyCell<"hop">) => {
  const words = useWords();
  const { item } = useForm();
  const part = def.meta.conversion!;
  const encodings = useEncodingsOf(part, item);
  const { operators, notices } = useMemo(() => conversionSummary(part, value, item, encodings, words), [part, value, item, encodings, words]);
  return (
    <span className="inline-flex flex-col gap-0.5">
      <span>{operators.join(" · ")}</span>
      <Notices items={notices} />
    </span>
  );
};
