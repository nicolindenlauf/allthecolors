/**
 * What the rest of an item says of one of its settings: whether it applies there, what fixes it, what
 * rule it breaks, how each of its options would do, what stands in for it while it is unset, and what
 * moves with it when it is set. Nothing is refused: what breaks a rule can still be chosen, and is said.
 *
 * A setting that is a part of something (Setting.part) has what that is made of to say: a field of a
 * colour image encoding, a step of a conversion, a number its operators take. The rules are the
 * manifests' (science/encodings); here they are put in words. A conversion of the library goes between
 * no encodings of its own: what of it applies between two is said where it is chosen (conversionSummary,
 * and the halts). Any setting of an item whose family says
 * what stops the calculations reading it (halts.ts) has those halts to say too: under the setting each
 * is about, and, on a choice of an item, at each option that would bring one.
 */
import { OPERATORS } from "../blocks/registry.ts";
import { intern, shownNumber } from "../science/colour.ts";
import {
  capital,
  checkHop,
  choose,
  FIELD_IDS,
  fieldOf,
  fieldPath,
  hopHolds,
  measuredWords,
  operatorStates,
  optionOf,
  optionStates,
  resolved,
  statusOf,
  STEP_IDS,
  validate,
  type Encoding,
  type FieldId,
  type HopChoice,
  type Level,
  type Side,
  type Status,
  type Texts,
  type Value,
  ungrouped,
} from "../science/encodings/index.ts";
import type { Library } from "./families.ts";
import { choiceOf } from "./families/conversions.ts";
import type { Item } from "./family.ts";
import type { Halts, ItemHalt } from "./halts.ts";
import { givenIn, overridden } from "./parts/encoding.ts";
import { at, setAt, type ConversionPart, type Part, type Setting } from "./schema.ts";
import type { ItemCite } from "./values.ts";

/** Texts in the viewer's terminology. */
export type Words = { of: (texts: Texts) => string; say: (text: string, values?: Partial<Encoding>) => string };
/** The encoding of an item of the library; undefined for one that isn't there. */
export type Encodings = (id: string) => Encoding | undefined;

/** What is said of a setting, and the sources of the rule or lock saying it: a broken rule's level, or
 * a note. */
export type Notice = { level: Level | "note"; text: string; cite?: readonly ItemCite[] };
/** What an option would be, chosen (Status), and why. */
export type OptionState = { status: Status; why: string[] };
/** A setting set: its path in its item, and its value (null: unset). */
export type Change = readonly [path: string, value: unknown];

export type Advice = {
  /** Whether it does anything in the item as it is: greyed where not, and why among the notices. */
  applies: boolean;
  notices: Notice[];
  /** By option id, "" leaving it unset; none for one nothing is said of. */
  options: ReadonlyMap<string, OptionState>;
  /** What the calculations take while it is unset; undefined where the item doesn't say. */
  standIn?: unknown;
  /** What the calculations take as it is (a field's value, "its colour primaries" the primaries);
   * undefined where the item doesn't say. */
  taken?: unknown;
  /** Setting it: itself first, then what moves with it. */
  changes: (value: unknown) => Change[];
};

const NO_OPTIONS: Advice["options"] = new Map();
/** How a broken rule is marked. */
export const LEVEL_MARKS: Record<Level, string> = { invalid: "⚠", unusual: "Unusual:" };

// ─────────────────────────────────────────────────────────────── a field of an encoding

const perEncoding = <T>(make: (encoding: Encoding, field: FieldId) => T) => {
  const made = new WeakMap<Encoding, Map<FieldId, T>>();
  return (encoding: Encoding, field: FieldId): T => {
    let mine = made.get(encoding);
    if (mine === undefined) made.set(encoding, (mine = new Map()));
    if (!mine.has(field)) mine.set(field, make(encoding, field));
    return mine.get(field)!;
  };
};
const validationOf = (() => {
  const of = perEncoding(validate);
  return (encoding: Encoding) => of(encoding, FIELD_IDS[0]);
})();
const statesOf = perEncoding(optionStates);

const fieldText = (field: FieldId, value: Value, { of }: Words): string => {
  if (value === null) return "unspecified";
  if (typeof value === "number") return `${shownNumber(value)} ${fieldOf(field).unit ?? ""}`.trim();
  return of(optionOf(field, value)?.name ?? { standard: measuredWords(value) ?? value });
};

/** What an encoding says of one of its fields: whether it applies, what locks it, the rules it breaks,
 * how each option would do (leaving it unspecified among them), what is taken for it. */
const fieldSays = (field: FieldId, encoding: Encoding, words: Words): Omit<Advice, "standIn" | "changes"> => {
  const { fields, issues } = validationOf(encoding);
  const { applies, because, lock } = fields[field];
  const notices: Notice[] = [];
  if (!applies) notices.push({ level: "note", text: `Doesn't apply: ${words.say(because!.reason, encoding)}`, cite: because!.cite });
  if (lock !== undefined) {
    const { by, reason, value, cite } = lock;
    const who = by.option === undefined ? words.of(fieldOf(by.field).name) : words.of(optionOf(by.field, by.option)?.name ?? { standard: by.option });
    // Chosen against its lock: kept as chosen, flagged until one of the two changes (an unset one:
    // what stands in for it, as the calculations take it).
    notices.push(
      resolved(encoding, field) === value
        ? { level: "note", text: `🔒 ${fieldText(field, value, words)}, by ${who}: ${words.say(reason, encoding)}`, cite }
        : { level: "invalid", text: `⚠ 🔒 ${who} locks it to ${fieldText(field, value, words)}: ${words.say(reason, encoding)}`, cite },
    );
  }
  for (const { field: about, kind, level, reason, cite } of issues)
    if (about === field && kind !== "lock") notices.push({ level, text: `${LEVEL_MARKS[level]} ${words.say(reason, encoding)}`, cite });
  return {
    applies,
    notices,
    options:
      fieldOf(field).value === "choice"
        ? new Map(
            statesOf(encoding, field).map(({ option, status, issues }) => [
              option?.id ?? "",
              { status, why: issues.map((issue) => words.say(issue.reason, encoding)) },
            ]),
          )
        : NO_OPTIONS,
    taken: resolved(encoding, field) ?? undefined,
  };
};

const fieldAdvice = (field: FieldId, item: unknown, words: Words): Advice => {
  const encoding = intern(ungrouped(item));
  return {
    ...fieldSays(field, encoding, words),
    standIn: resolved({ ...encoding, [field]: null }, field) ?? undefined,
    // The choice as made; the fields it locks move with it, nothing else does (science: `choose`).
    changes: (value) => {
      const next = choose(encoding, field, value as Value);
      return [[fieldPath(field), value], ...FIELD_IDS.filter((id) => id !== field && next[id] !== encoding[id]).map((id): Change => [fieldPath(id), next[id]])];
    },
  };
};

/** A field of an encoding of the library an item names, given in its place (your display's, as it
 * is): what the encoding with every field so given (overridden) says of it. Left unset, the
 * encoding's own is taken (with the others given), and its status is that encoding's. It alone is
 * written: what its locks move moves where it is chosen in the encoding (overridden). */
const overrideAdvice = (
  { field, encoding: named, under }: Extract<Part, { is: "override" }>,
  path: string,
  item: Item,
  words: Words,
  library: Partial<Library> | undefined,
): Advice => {
  const id = at(item, named);
  const base = typeof id === "string" ? library?.encodings?.[id]?.encoding : undefined;
  if (base === undefined) return plain(path);
  const given = givenIn(item, under);
  const encoding = overridden(base, given);
  const without = overridden(base, { ...given, [field]: null });
  const says = fieldSays(field, encoding, words);
  const unset = validationOf(without).issues.filter((issue) => issue.involves.includes(field));
  return {
    ...says,
    options:
      says.options === NO_OPTIONS
        ? NO_OPTIONS
        : new Map([...says.options, ["", { status: statusOf(true, false, unset), why: unset.map((issue) => words.say(issue.reason, without)) }]]),
    standIn: resolved(without, field) ?? undefined,
    changes: (value) => [[path, value]],
  };
};

// ─────────────────────────────────────────────────────────────── a conversion

/** An encoding of which nothing is known: a conversion's rules on it neither hold nor fail. */
const UNKNOWN = Object.fromEntries(FIELD_IDS.map((field) => [field, null])) as Encoding;

/** The encodings of the library a conversion an item shows goes between, where the item chooses them. */
const endsIn = ({ from, to, toOverrides }: ConversionPart, item: unknown, encodings: Encodings): { from: Encoding; to: Encoding } => {
  const end = (path: string | undefined): Encoding => {
    const there = path === undefined ? undefined : at(item, path);
    return (typeof there === "string" ? encodings(there) : undefined) ?? UNKNOWN;
  };
  const target = end(to);
  return { from: end(from), to: toOverrides === undefined || target === UNKNOWN ? target : overridden(target, givenIn(item, toOverrides)) };
};

const plain = (path: string, rest: Partial<Advice> = {}): Advice => ({
  applies: true,
  notices: [],
  options: NO_OPTIONS,
  changes: (value) => [[path, value]],
  ...rest,
});

/** A step of a conversion of the library: which operator another performs, and each one's own. */
const stepAdvice = (path: string, step: (typeof STEP_IDS)[number], item: Item, words: Words): Advice => {
  const choice = choiceOf(item);
  const states = operatorStates(null, UNKNOWN, UNKNOWN, choice, step);
  const mine = states.find(({ operator }) => operator.id === choice[step]);
  const notices: Notice[] = [];
  if (mine?.status === "inapplicable") notices.push({ level: "note", text: `Doesn't apply: ${words.say(mine.because ?? "")}` });
  for (const { level, reason, cite } of mine?.issues ?? []) notices.push({ level, text: `${LEVEL_MARKS[level]} ${words.say(reason)}`, cite });
  return plain(path, {
    applies: mine?.status !== "inapplicable",
    notices,
    options: new Map(states.map(({ operator, status, issues }) => [operator.id, { status, why: issues.map((issue) => words.say(issue.reason)) }])),
  });
};

/** Whether a number a conversion of the library takes goes unused: no operator chosen takes it (where
 * one does, which encodings it goes between say whether it applies). */
const unusedParam = (param: string, item: Item): boolean => {
  const choice = choiceOf(item);
  const { steps } = checkHop(null, UNKNOWN, UNKNOWN, choice);
  return !STEP_IDS.filter((step) => steps[step].performedBy === undefined)
    .flatMap((step) => OPERATORS.get(choice[step])?.params ?? [])
    .some((p) => p.id === param);
};

/** What a conversion does as an item shows it (`part`: where it runs, and between which of the item's
 * encodings): its operators by name, those that don't apply there left out; what breaks their rules
 * there; and the numbers they take that don't apply there. */
export const conversionSummary = (
  part: ConversionPart,
  choice: HopChoice,
  item: unknown,
  encodings: Encodings,
  words: Words,
): { operators: string[]; notices: Notice[] } => {
  const ends = endsIn(part, item, encodings);
  const { from, to } = ends;
  const { steps, issues } = checkHop(part.hop, from, to, choice);
  /** A rule's reason, naming what the encoding on its side has. */
  const said = (reason: string, side: Side | undefined) => words.say(reason, side && ends[side]);
  const named = (id: string) => words.of(OPERATORS.get(id)?.name ?? { standard: id });
  const running = STEP_IDS.filter((step) => steps[step].applies && steps[step].performedBy === undefined);
  const unused = running.flatMap((step) =>
    (OPERATORS.get(choice[step])?.params ?? []).flatMap((p) => {
      const rule = (p.applies ?? []).find((each) => hopHolds(each, from, to) === false);
      const name = words.of(p.name);
      return rule === undefined ? [] : [{ level: "note" as const, text: `${capital(name)} not used: ${said(rule.reason, rule.side)}`, cite: rule.cite }];
    }),
  );
  return {
    operators: running.map((step) => named(choice[step])),
    notices: [
      ...issues.map(({ level, operator, reason, side, cite }) => ({ level, text: `${LEVEL_MARKS[level]} ${named(operator)}: ${said(reason, side)}`, cite })),
      ...unused,
    ],
  };
};

// ─────────────────────────────────────────────────────────────── what stops the calculations

/** What stops the calculations reading an item (its family's), the items of the families those read,
 * and its id, where it is an item of the library. */
type Halting = { halts: Halts; library: Partial<Library>; id: string | null };

const haltsNow = new WeakMap<Item, WeakMap<Partial<Library>, Map<string | null, ItemHalt[]>>>();
/** An item's halts, worked out once per item, library and id as they are. */
const haltsOf = (item: Item, { halts, library, id }: Halting): ItemHalt[] => {
  let mine = haltsNow.get(item);
  if (mine === undefined) haltsNow.set(item, (mine = new WeakMap()));
  let byId = mine.get(library);
  if (byId === undefined) mine.set(library, (byId = new Map()));
  if (!byId.has(id)) byId.set(id, halts.of(item, library, id));
  return byId.get(id)!;
};

/** The halts about a setting, under it; on a choice of an item, each item (and leaving it unset) with
 * the halts involving the setting that choosing it would bring. */
const haltAdvice = (setting: Setting, path: string, item: Item, halting: Halting): Pick<Advice, "notices" | "options"> => {
  const notices = haltsOf(item, halting)
    .filter(({ about }) => about === path)
    .map(({ text, cite }): Notice => ({ level: "invalid", text: `${LEVEL_MARKS.invalid} ${text}`, cite }));
  if (setting.type.is !== "item") return { notices, options: NO_OPTIONS };
  const ids = [...Object.keys(halting.library[setting.type.family] ?? {}), ...(setting.unset === undefined ? [] : [""])];
  const options = new Map(
    ids.map((id): [string, OptionState] => {
      const brought = halting.halts.of(setAt(item, path, id === "" ? null : id), halting.library, halting.id).filter(({ involves }) => involves.includes(path));
      return [id, { status: brought.length > 0 ? "invalid" : "ok", why: brought.map(({ text }) => text) }];
    }),
  );
  return { notices, options };
};

// ─────────────────────────────────────────────────────────────── any setting

const partAdvice = ({ part }: Setting, path: string, item: Item, words: Words, library?: Partial<Library>): Advice => {
  switch (part?.is) {
    case undefined:
      return plain(path);
    case "field":
      return fieldAdvice(part.field, item, words);
    case "override":
      return overrideAdvice(part, path, item, words, library);
    case "step":
      return stepAdvice(path, part.step, item, words);
    case "operatorParam":
      return unusedParam(part.param, item)
        ? plain(path, { applies: false, notices: [{ level: "note", text: "Not used: no operator chosen takes it" }] })
        : plain(path);
  }
};

/** What an item says of its setting at a path; `halting`: what stops the calculations reading it,
 * where its family says. */
export const adviceOf = (setting: Setting, path: string, item: Item, words: Words, halting?: Halting): Advice => {
  const advice = partAdvice(setting, path, item, words, halting?.library);
  if (halting === undefined) return advice;
  const { notices, options } = haltAdvice(setting, path, item, halting);
  return { ...advice, notices: [...advice.notices, ...notices], options: options.size > 0 ? options : advice.options };
};
