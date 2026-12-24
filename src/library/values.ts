/**
 * The values settings take, by type: whether a value is one, and how it is written in a library file
 * and read from one. A file may write some more readably than the app holds them: text over several
 * lines as a list of them, a formula as its declaration and its lines, chromaticities given as numbers
 * as numbers. Each reads back as what was written.
 */
import { writeDeclaration } from "../formulas/declaration.ts";
import { seedValueOf } from "../science/colour.ts";
import { curveProblem } from "../science/curve.ts";
import {
  MEASURED_WORDS,
  measuredProblem,
  measuredText,
  numbersIn,
  primariesXy,
  ruleProblem,
  whiteXy,
  type Condition,
  type Measured,
} from "../science/encodings/index.ts";
import type { Xy } from "../science/linear.ts";
import { SOURCES, type Checked, type Link } from "../science/sources.ts";
import { at, isGroup, startOf, type Node, type Setting, type ValueType } from "./schema.ts";

/** A source an item cites: one the app knows, or its own (where in it, `at`), and how far it was checked. */
export type ItemCite = ({ source: keyof typeof SOURCES; at?: string } | { title: string; url?: string; at?: string }) & Checked;

/** A rule an item states of an encoding (a generator's, of the working encoding): the manifests' kind,
 * its sources the item's kind. */
export type ItemRule = Condition & { reason: string; cite: readonly ItemCite[] };

/** Whether two plain values are the same. */
export const same = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null || Array.isArray(a) !== Array.isArray(b)) return false;
  const [ka, kb] = [Object.keys(a), Object.keys(b)];
  return ka.length === kb.length && ka.every((k) => Object.hasOwn(b, k) && same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** What a setting that may be left unset (WhenUnset) keeps: its own value (null: none of its own), and
 * whether that is ignored, the setting left unset, what stands in for it taken, its own kept in place
 * until it is taken back. Kept so always, its default too, as one key: what is kept is told apart from
 * that default field by field, so leaving a value unset keeps only that, and the value goes on
 * following the default. A file writes the value alone, or, ignored, {"value": …, "ignored": true}. */
export type Ignorable = { value: unknown; ignored: boolean };
export const isIgnorable = (value: unknown): value is Ignorable =>
  isRecord(value) && Object.keys(value).length === 2 && Object.hasOwn(value, "value") && typeof value.ignored === "boolean";
/** A value as a setting keeps it: where it may be left unset, its own, not ignored (one kept already
 * as it is). */
export const keptOf = ({ unset }: Pick<Setting, "unset">, value: unknown): unknown =>
  unset === undefined || isIgnorable(value) ? value : { value, ignored: false };
/** What a setting keeps before anything is given it (schema.ts startOf). */
export const keptStart = (setting: Setting): unknown => keptOf(setting, startOf(setting));
/** Its own value, ignored or not. */
const ownOf = (value: unknown): unknown => (isIgnorable(value) ? value.value : value);
/** A value as kept, as what reads it takes it: an ignored one unset. */
export const inEffect = (value: unknown): unknown => (isIgnorable(value) ? (value.ignored ? null : value.value) : value);
const shown = (v: unknown) => {
  const text = JSON.stringify(v) ?? String(v);
  return text.length > 60 ? `${text.slice(0, 59)}…` : text;
};

const citeProblem = (cite: unknown): string | null => {
  if (!isRecord(cite)) return `${shown(cite)} is no source: {"source": a source the app knows} or {"title": …, "url": …}`;
  const extra = Object.keys(cite).find((k) => !["source", "title", "url", "at", "verify", "secondHand"].includes(k));
  if (extra !== undefined) return `a source has "source", or "title" and "url", and "at", "verify" and "secondHand", not ${shown(extra)}`;
  if (cite.verify !== undefined && !(typeof cite.verify === "string" && cite.verify.trim() !== ""))
    return `a source's "verify" says what is still to be checked`;
  if (cite.secondHand !== undefined && cite.secondHand !== true) return `a source's "secondHand" is true, or left out`;
  if ("source" in cite)
    return typeof cite.source === "string" && Object.hasOwn(SOURCES, cite.source)
      ? null
      : `no source ${shown(cite.source)} (one the app doesn't know: give its "title" and "url")`;
  if (typeof cite.title !== "string" || cite.title.trim() === "") return `a source needs a "title"`;
  if (cite.url !== undefined && !(typeof cite.url === "string" && /^https?:\/\//.test(cite.url)))
    return `the source ${shown(cite.title)}: its "url" is a web address (https://…)`;
  return null;
};

/** What is wrong with a value of a type; null where nothing is. */
export const problemOf = (type: ValueType, value: unknown): string | null => {
  switch (type.is) {
    case "text":
    case "lines":
    case "formula":
    case "definition":
    case "item":
      return typeof value === "string" ? null : `${shown(value)} is not text`;
    case "number":
      if (typeof value !== "number" || !Number.isFinite(value)) return `${shown(value)} is not a number`;
      if (type.whole && !Number.isInteger(value)) return `${value} is not a whole number`;
      if ((type.min !== undefined && value < type.min) || (type.max !== undefined && value > type.max))
        return `${value} is not ${type.max === undefined ? `${type.min} or more` : type.min === undefined ? `${type.max} or less` : `between ${type.min} and ${type.max}`}`;
      return null;
    case "choice":
      if (type.options.some((o) => o.id === value)) return null;
      if (type.measured !== undefined && numbersIn(value) !== null) return measuredProblem(type.measured, value);
      return `${shown(value)} is not one of ${type.options.map((o) => o.id).join(", ")}${type.measured === undefined ? "" : `, nor numbers: ${MEASURED_WORDS[type.measured]}`}`;
    case "seed":
      return seedValueOf(value) !== null ? null : `${shown(value)} is not a list of numbers`;
    case "curve":
      return curveProblem(value);
    case "sources":
      if (!Array.isArray(value)) return "sources are a list";
      return value.map(citeProblem).find((p) => p !== null) ?? null;
    case "rules":
      if (!Array.isArray(value)) return "rules are a list";
      for (const rule of value) {
        const problem = ruleProblem(rule) ?? problemOf({ is: "sources" }, (rule as { cite: unknown }).cite);
        if (problem !== null) return problem;
      }
      return null;
  }
};

/** What is wrong with a value as a setting keeps it (where it may be left unset, an Ignorable); null
 * where nothing is. */
export const keptProblem = ({ type, unset }: Pick<Setting, "type" | "unset">, value: unknown): string | null => {
  if (unset === undefined) return problemOf(type, value);
  if (!isIgnorable(value)) return `${shown(value)} is not {"value": …, "ignored": true or false}`;
  return value.value === null ? null : problemOf(type, value.value);
};

// ─────────────────────────────────────────────────────────────── in a file

/** A value as a file gives it, or what is wrong with it. */
export type Read = { value: unknown; problem?: undefined } | { value?: undefined; problem: string };

const isLines = (v: unknown): v is string[] => Array.isArray(v) && v.every((line) => typeof line === "string");
const textOf = (raw: unknown) => (isLines(raw) ? raw.join("\n") : raw);

/** Chromaticities as a file writes them: a white's [x, y], primaries' or a gamut's {"red": [x, y],
 * "green": …, "blue": …}, as the building blocks give theirs. */
const THREE_FILE = '{"red": [x, y], "green": [x, y], "blue": [x, y]}';
const MEASURED_FILE: Record<Measured, string> = { white: "[x, y]", primaries: THREE_FILE, gamut: THREE_FILE };
const isXy = (v: unknown): v is Xy => Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number");
/** Chromaticities written in a file, as an encoding holds them (measured.ts); null where they aren't
 * written so. */
const measuredRead = (kind: Measured, raw: object): string | null => {
  if (kind === "white") return isXy(raw) ? measuredText(raw) : null;
  const { red, green, blue, ...rest } = raw as Record<string, unknown>;
  return Object.keys(rest).length === 0 && isXy(red) && isXy(green) && isXy(blue) ? measuredText({ red, green, blue }) : null;
};

/** Reads a value of a type from a file. */
export const readValue = (type: ValueType, raw: unknown): Read => {
  let value = raw;
  if (type.is === "lines" || type.is === "definition") value = textOf(raw);
  else if (type.is === "formula") {
    if (isRecord(raw)) {
      const extra = Object.keys(raw).find((k) => k !== "declaration" && k !== "lines");
      if (extra !== undefined || !isRecord(raw.declaration) || !(isLines(raw.lines) || typeof raw.lines === "string"))
        return { problem: `a formula is text, its lines, or {"declaration": {…}, "lines": [math.js lines, the last one giving colour n]}` };
      value = `${writeDeclaration(raw.declaration)}\n${textOf(raw.lines)}`;
    } else value = textOf(raw);
  } else if (type.is === "choice" && type.measured !== undefined && typeof raw === "object" && raw !== null) {
    const text = measuredRead(type.measured, raw);
    if (text === null) return { problem: `chromaticities are written ${MEASURED_FILE[type.measured]}` };
    value = text;
  }
  const problem = problemOf(type, value);
  return problem === null ? { value } : { problem };
};

/** Reads a setting's value from a file, as the setting keeps it: its own, or, where it may be left
 * unset, one ignored ({"value": …, "ignored": true}). */
export const readKept = (setting: Pick<Setting, "type" | "unset">, raw: unknown): Read => {
  const written = isIgnorable(raw);
  if (written && setting.unset === undefined) return { problem: `it can't be left unset, so nothing of it is {"value": …, "ignored": …}` };
  const read = readValue(setting.type, written ? raw.value : raw);
  return read.problem === undefined ? { value: written ? { value: read.value, ignored: raw.ignored } : keptOf(setting, read.value) } : read;
};

const writeFormula = (text: string): unknown => {
  // Its declaration as JSON where that writes the same text again, else its lines as they are.
  const end = text.indexOf("\n}\n");
  if (text.startsWith("{\n") && end !== -1)
    try {
      const declaration = JSON.parse(text.slice(0, end + 2)) as Record<string, unknown>;
      if (writeDeclaration(declaration) === text.slice(0, end + 2)) return { declaration, lines: text.slice(end + 3).split("\n") };
    } catch {
      // Not JSON (math.js takes more than JSON does).
    }
  return text.includes("\n") ? text.split("\n") : text;
};
/** A value as a file gives it. */
export const writeValue = (type: ValueType, value: unknown): unknown => {
  if (type.is === "formula") return writeFormula(String(value));
  if (type.is === "choice" && type.measured !== undefined && numbersIn(value) !== null) {
    const xy = type.measured === "white" ? whiteXy(value) : primariesXy(value);
    if (xy !== null) return "red" in xy ? { red: [...xy.red], green: [...xy.green], blue: [...xy.blue] } : [...xy];
  }
  if ((type.is === "lines" || type.is === "definition") && String(value).includes("\n")) return String(value).split("\n");
  return value;
};
/** A setting's value as a file gives it, from what it keeps: its own value, or, ignored,
 * {"value": its value, "ignored": true}; null where it has none. */
export const writeKept = (type: ValueType, value: unknown): unknown => {
  const own = ownOf(value);
  if (own === null || own === undefined) return null;
  return isIgnorable(value) && value.ignored ? { value: writeValue(type, own), ignored: true } : writeValue(type, own);
};

// ─────────────────────────────────────────────────────────────── a tree of them

/** What is wrong somewhere in a file, at a path of it. */
export type Problem = { at: string; problem: string };

/** The settings a file's object gives, by path; each thing in it that is no setting, or no value of
 * its setting, a problem. One left out isn't: it is as the setting starts (or unset); one that has to
 * be given is. */
export const readTree = (nodes: readonly Node[], raw: unknown): { values: Map<string, unknown>; problems: Problem[] } => {
  const values = new Map<string, unknown>();
  const problems: Problem[] = [];
  const walk = (of: readonly Node[], value: unknown, under: string) => {
    if (!isRecord(value)) return void problems.push({ at: under.slice(0, -1), problem: `${shown(value)} is no object` });
    for (const key of Object.keys(value))
      if (!of.some((node) => node.id === key)) problems.push({ at: `${under}${key}`, problem: `no such setting: ${of.map((node) => node.id).join(", ")}` });
    for (const node of of) {
      const path = `${under}${node.id}`;
      const given = value[node.id];
      if (isGroup(node)) walk(node.settings, given ?? {}, `${path}/`);
      else if (given === undefined || given === null) {
        if (node.unset === undefined && node.default === undefined) problems.push({ at: path, problem: "has to be given" });
        else if (given === null && node.unset === undefined) problems.push({ at: path, problem: "can't be left unset" });
      } else {
        const read = readKept(node, given);
        if (read.problem === undefined) values.set(path, read.value);
        else problems.push({ at: path, problem: read.problem });
      }
    }
  };
  walk(nodes, raw, "");
  return { values, problems };
};

/** Whether a setting has nothing to write: unset, or an empty name, note or list of sources. One that
 * has to be given (no default, never unset: a formula, a definition) is written empty too, so it
 * reads back (readTree). */
const empty = (node: Setting, kept: unknown) => {
  const value = ownOf(kept);
  return (
    value === undefined ||
    value === null ||
    ((value === "" || (Array.isArray(value) && value.length === 0)) && (node.unset !== undefined || node.default !== undefined))
  );
};
/** A nested item as a file gives it: all of its settings, what is unset or empty left out. */
export const writeTree = (nodes: readonly Node[], item: unknown): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const node of nodes) {
    if (isGroup(node)) {
      const group = writeTree(node.settings, at(item, node.id) ?? {});
      if (Object.keys(group).length > 0) out[node.id] = group;
      continue;
    }
    const value = at(item, node.id);
    if (!empty(node, value)) out[node.id] = writeKept(node.type, value);
  }
  return out;
};

/** A citation as a link, with where in its source, and how far it was checked. */
export const linkOf = (cite: ItemCite): Link => {
  const { title, href } = "source" in cite ? SOURCES[cite.source] : { title: cite.title, href: cite.url ?? "" };
  return {
    title,
    href,
    ...("source" in cite ? { source: cite.source } : {}),
    ...(cite.at === undefined ? {} : { at: cite.at }),
    ...(cite.verify === undefined ? {} : { verify: cite.verify }),
    ...(cite.secondHand ? { secondHand: true } : {}),
  };
};
