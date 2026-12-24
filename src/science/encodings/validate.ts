/**
 * Reading the manifests against a colour image encoding: which fields apply, which are locked and
 * to what, which rules fail, and what each option of a field would be if chosen. Nothing here knows
 * a field or an option by name: every rule comes from the manifests, read in their language
 * (rules.ts).
 */
import { FIELDS, fieldOf, inapplicableBy, isGiven, keepsField, locksIn, optionOf, readingOf, resolved, takenOf } from "./fields.ts";
import { measuredProblem, numbersIn } from "./measured.ts";
import { formulaFields, holds, ruleFields, statusOf, workedFields } from "./rules.ts";
import { say } from "./terminology.ts";
import { FIELD_IDS, type Cite, type Condition, type Encoding, type FieldId, type Level, type Option, type Rule, type Status, type Value } from "./types.ts";

/** Whose manifest says something: a field's own, or one of its options'. */
export type By = { field: FieldId; option?: string };

export type Issue = {
  level: Level;
  /** rule: a requires or recommends failed; lock: a field differs from what locks it; conflict:
   * two locks disagree; value: a value no option or rule allows. */
  kind: "rule" | "lock" | "conflict" | "value";
  /** The field it is about. */
  field: FieldId;
  by: By;
  /** Every field it reads: an option of any of these would change it. */
  involves: FieldId[];
  reason: string;
  cite: readonly Cite[];
};

export type FieldState = {
  applies: boolean;
  /** The rule of its `applies` that failed, where it doesn't. */
  because?: Rule;
  /** What fixes its value, and to what. */
  lock?: { value: Value; by: By; reason: string; cite: readonly Cite[] };
};

export type Validation = {
  fields: Record<FieldId, FieldState>;
  issues: Issue[];
  /** No invalid issue. */
  valid: boolean;
};

/** Which fields apply: none of their `applies` rules failing. */
const applying = (values: Encoding): Record<FieldId, FieldState> =>
  Object.fromEntries(
    FIELDS.map(({ id }) => {
      const because = inapplicableBy(values, id);
      return [id, because === undefined ? { applies: true } : { applies: false, because }];
    }),
  ) as Record<FieldId, FieldState>;

/** Everything the manifests say of an encoding. Its rules and locks read each field as the
 * calculations take it (given, or what stands in for it): what they take obeys them. */
export const validate = (values: Encoding): Validation => {
  const fields = applying(values);
  const taken = takenOf(values);
  const reading = readingOf(values, taken);
  const issues: Issue[] = [];
  const active: { field: FieldId; option: Option }[] = [];

  for (const field of FIELDS) {
    if (!fields[field.id].applies) continue;
    const value = values[field.id];
    if (!isGiven(value)) {
      if (field.unset === undefined)
        issues.push({
          level: "invalid",
          kind: "value",
          field: field.id,
          by: { field: field.id },
          involves: [field.id],
          reason: "{" + field.id + "} must be given",
          cite: field.cite,
        });
      continue;
    }
    if (field.value !== "choice") {
      if (typeof value !== "number" || !Number.isFinite(value))
        issues.push({
          level: "invalid",
          kind: "value",
          field: field.id,
          by: { field: field.id },
          involves: [field.id],
          reason: `{${field.id}} must be a number, in ${field.unit}`,
          cite: field.cite,
        });
      continue;
    }
    const option = optionOf(field.id, String(value));
    if (option === undefined) {
      // Numbers given where the field takes them (measured.ts): no option's, so none of an option's rules.
      const numbers = field.measured !== undefined && numbersIn(value) !== null;
      const problem = numbers ? measuredProblem(field.measured!, value) : "";
      if (problem !== null)
        issues.push({
          level: "invalid",
          kind: "value",
          field: field.id,
          by: { field: field.id },
          involves: [field.id],
          reason: numbers ? `{${field.id}}: ${problem}` : `{${field.id}} has no option ${value}`,
          cite: field.cite,
        });
      continue;
    }
    active.push({ field: field.id, option });
  }

  const check = (rules: readonly Rule[] | undefined, level: Level, field: FieldId, by: By) => {
    for (const rule of rules ?? [])
      if (holds(rule, reading) === false)
        issues.push({ level, kind: "rule", field, by, involves: [...new Set([field, ...ruleFields(rule)])], reason: rule.reason, cite: rule.cite });
  };

  const holding = locksIn(values, reading);
  for (const { field, option } of active) {
    const by = { field, option: option.id };
    check(option.requires, "invalid", field, by);
    check(option.recommends, "unusual", field, by);
    for (const { lock, value } of holding.filter((h) => h.by.field === field)) {
      const involves = [...new Set([lock.field, field, ...workedFields(lock), ...(lock.when ?? []).flatMap(ruleFields)])];
      const earlier = fields[lock.field].lock;
      if (earlier !== undefined && earlier.value !== value) {
        issues.push({
          level: "invalid",
          kind: "conflict",
          field: lock.field,
          by,
          involves: [...involves, earlier.by.field],
          reason: lock.reason,
          cite: lock.cite,
        });
        continue;
      }
      fields[lock.field].lock = { value, by, reason: lock.reason, cite: lock.cite };
      if (taken[lock.field] !== value) issues.push({ level: "invalid", kind: "lock", field: lock.field, by, involves, reason: lock.reason, cite: lock.cite });
    }
  }

  for (const field of FIELDS) {
    if (!fields[field.id].applies) continue;
    check(field.requires, "invalid", field.id, { field: field.id });
    check(field.recommends, "unusual", field.id, { field: field.id });
  }

  return { fields, issues, valid: issues.every((issue) => issue.level !== "invalid") };
};

/** Rules of the manifests' kind stated elsewhere (a generator's, of the working encoding it works
 * in), read against an encoding as its own are: those that fail. Merged onto the manifests', the
 * encoding is valid only where none does. */
export const failing = <R extends Condition>(values: Encoding, rules: readonly R[]): R[] => {
  const reading = readingOf(values);
  return rules.filter((rule) => holds(rule, reading) === false);
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
/** What is wrong with a rule stated elsewhere than the manifests, as data (its sources aside: whose
 * they are checks them); null where nothing is. */
export const ruleProblem = (rule: unknown): string | null => {
  const shape = '{"field": …, "in": […] or "notIn": […], "reason": …, "cite": […]}, or {"formula": …, "reason": …, "cite": […]}';
  if (!isRecord(rule)) return `a rule is ${shape}`;
  const extra = Object.keys(rule).find((k) => !["field", "in", "notIn", "formula", "reason", "cite"].includes(k));
  // A field and what it may be, or a formula: never both, nor neither.
  if (extra !== undefined || "field" in rule === "formula" in rule || ("formula" in rule && ("in" in rule || "notIn" in rule))) return `a rule is ${shape}`;
  if (typeof rule.reason !== "string" || rule.reason.trim() === "") return 'a rule says why it fails: its "reason"';
  try {
    say(rule.reason, "standard");
  } catch (e) {
    return `its reason: ${(e as Error).message}`;
  }
  if (!Array.isArray(rule.cite)) return 'a rule\'s "cite" is a list of sources (none: [])';
  if ("formula" in rule) {
    if (typeof rule.formula !== "string") return 'a rule\'s "formula" is text';
    try {
      formulaFields(rule.formula);
      return null;
    } catch (e) {
      return (e as Error).message;
    }
  }
  const field = rule.field;
  if (typeof field !== "string" || !(FIELD_IDS as readonly string[]).includes(field)) return `"field" is one of ${FIELD_IDS.join(", ")}`;
  if (rule.in === undefined && rule.notIn === undefined) return `a rule on ${field} says what it may be ("in") or may not ("notIn")`;
  for (const list of [rule.in, rule.notIn]) {
    if (list === undefined) continue;
    if (!Array.isArray(list)) return `"in" and "notIn" are lists of ${field}'s options`;
    const unknown = list.find((v) => typeof v !== "string" || optionOf(field as FieldId, v) === undefined);
    if (unknown !== undefined) return `${field} has no option ${JSON.stringify(unknown)}`;
  }
  return null;
};

/** A field whose value stands for another's (Option.standsFor: a gamut "its colour primaries", given
 * or standing in) keeps its meaning where a lock moves that other field: it takes the value it stood
 * for. A colour model with no primaries of its own (OKLCh) leaves the medium's gamut as it was. */
const keepingMeaning = (before: Encoding, after: Encoding, keep?: FieldId): Encoding => {
  const out = { ...after };
  for (const id of FIELD_IDS) {
    if (id === keep) continue;
    const value = isGiven(after[id]) ? after[id] : (fieldOf(id).unset?.value ?? null);
    const of = typeof value === "string" ? optionOf(id, value)?.standsFor : undefined;
    if (of === undefined || before[of] === after[of] || inapplicableBy(after, id) !== undefined) continue;
    const meant = resolved(before, of);
    if (typeof meant === "string" && optionOf(id, meant) !== undefined) out[id] = meant;
  }
  return out;
};

/** The encoding with every lock applied, `keep` aside (left as it is, to see what choosing it does). */
export const applyLocks = (values: Encoding, keep?: FieldId): Encoding => {
  let current = { ...values };
  for (let pass = 0; pass < FIELD_IDS.length; pass++) {
    const { fields } = validate(current);
    const taken = takenOf(current);
    const next = { ...current };
    let changed = false;
    for (const id of FIELD_IDS) {
      const lock = fields[id].lock;
      if (id === keep || lock === undefined || taken[id] === lock.value) continue;
      next[id] = lock.value;
      changed = true;
    }
    if (!changed) return current;
    current = keepingMeaning(current, next, keep);
  }
  throw new Error("Locks that never settle");
};

/**
 * An encoding with one field chosen, as the page enters a choice: the value kept as chosen, and the
 * fields the choice locks (its own locks, and those of the fields it moves in turn) moved to what
 * they are locked to. Nothing else changes: a field that already differed from its lock stays as it
 * is (validate flags it), and a choice against a lock is kept (flagged too), never undone.
 */
export const choose = (values: Encoding, field: FieldId, value: Value): Encoding => {
  let before = validate(values).fields;
  let current: Encoding = { ...values, [field]: value };
  for (let pass = 0; pass < FIELD_IDS.length; pass++) {
    const { fields } = validate(current);
    const taken = takenOf(current);
    const next = { ...current };
    let changed = false;
    for (const id of FIELD_IDS) {
      const lock = fields[id].lock;
      if (id === field || lock === undefined || taken[id] === lock.value) continue;
      // A lock that was there before the choice, as it was: not the choice's doing.
      const earlier = before[id].lock;
      if (earlier !== undefined && earlier.value === lock.value) continue;
      next[id] = lock.value;
      changed = true;
    }
    if (!changed) return current;
    before = fields;
    current = keepingMeaning(current, next, field);
  }
  throw new Error("Locks that never settle");
};

/** An encoding with several fields chosen, one after the other in the fields' order. */
export const chooseEach = (values: Encoding, given: Partial<Encoding>): Encoding =>
  FIELD_IDS.reduce((e, field) => (given[field] === undefined ? e : choose(e, field, given[field])), values);

/** What a choice field can be: its options, and unspecified (null) where it may be left so. */
const choicesOf = (field: FieldId): (Option | null)[] => [...(fieldOf(field).options ?? []), ...(fieldOf(field).unset === undefined ? [] : [null])];

/** What each option of a choice field would be, chosen in this encoding (`choose`: with the locks
 * the choice brings moving the fields they fix): the issues about the field or reading it decide.
 * Null among them: leaving it unspecified, where it may be. */
export const optionStates = (values: Encoding, field: FieldId): { option: Option | null; status: Status; issues: Issue[] }[] => {
  const { applies } = applying(values)[field];
  return choicesOf(field).map((option) => {
    if (!applies) return { option, status: "inapplicable", issues: [] };
    const { issues } = validate(choose(values, field, option?.id ?? null));
    const mine = issues.filter((issue) => issue.involves.includes(field));
    const locked = mine.some((issue) => issue.kind === "lock" && issue.field === field);
    return { option, status: statusOf(true, locked, mine), issues: mine };
  });
};

const settled = new Map<string, Encoding>();

/**
 * The encoding nearest `values` the manifests take as valid: its locks applied, then, where rules
 * still fail, choice fields the failing rules read (`fixed` aside) set to other options, one change
 * at a time, breadth first, up to `depth` changes, the first valid in field and option order. Where
 * nothing valid is found that near, the one with the fewest invalid issues. Fixed fields stay as
 * given (`keepsField`): a change whose locks would move them is not taken.
 */
export const settle = (values: Encoding, fixed: readonly FieldId[] = [], depth = 3): Encoding => {
  const key = JSON.stringify([values, fixed, depth]);
  const known = settled.get(key);
  if (known !== undefined) return known;
  const invalid = (e: Encoding) => validate(e).issues.filter((issue) => issue.level === "invalid");
  const keeps = (e: Encoding) => fixed.every((field) => keepsField(e, values, field));
  const start = applyLocks(values);
  let best = { encoding: start, issues: invalid(start) };
  let frontier = [best];
  const seen = new Set([JSON.stringify(start)]);
  for (let level = 0; level < depth && best.issues.length > 0; level++) {
    const next: typeof frontier = [];
    for (const { encoding, issues } of frontier) {
      const fields = FIELD_IDS.filter(
        (field) => !fixed.includes(field) && fieldOf(field).value === "choice" && issues.some((issue) => issue.involves.includes(field)),
      );
      for (const field of fields)
        for (const option of choicesOf(field)) {
          const value = option?.id ?? null;
          if (value === encoding[field]) continue;
          let candidate: Encoding;
          try {
            candidate = applyLocks({ ...encoding, [field]: value });
          } catch {
            continue;
          }
          const id = JSON.stringify(candidate);
          if (seen.has(id) || !keeps(candidate)) continue;
          seen.add(id);
          const found = { encoding: candidate, issues: invalid(candidate) };
          if (found.issues.length === 0) {
            settled.set(key, candidate);
            return candidate;
          }
          next.push(found);
        }
    }
    next.sort((a, b) => a.issues.length - b.issues.length);
    if (next.length > 0 && next[0].issues.length < best.issues.length) best = next[0];
    frontier = next.slice(0, 8);
  }
  settled.set(key, best.encoding);
  return best.encoding;
};
