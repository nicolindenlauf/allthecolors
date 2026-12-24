/**
 * A value as it is, under what draws it: what hovering a value shows, wherever one is drawn (entry.tsx
 * says what hovering is for). JSON, its numbers in full (NaN and Infinity as they are) and a list of
 * plain values on one line; a function as its code; a long one cut short.
 */

const MAX_LINES = 40;

const plain = (value: unknown): unknown => {
  if (typeof value === "function") return "code" in value ? value.code : String(value);
  if (ArrayBuffer.isView(value) && !(value instanceof DataView)) return Array.from(value as unknown as ArrayLike<number>);
  if (value instanceof Map) return Object.fromEntries(value);
  if (value instanceof Set) return [...value];
  if (value === undefined) return null;
  return value;
};

/** A plain value as it is written: a number as it is (NaN, Infinity: JSON writes null), else as JSON
 * writes it; null for a list or an object. */
const scalar = (value: unknown): string | null => {
  if (typeof value === "number" || typeof value === "bigint") return String(value);
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? String(value);
  return null;
};

/** A value as JSON writes it, two spaces in, but its numbers as they are and a list holding no list or
 * object on one line. Throws where it holds itself, as JSON.stringify does. */
const written = (raw: unknown, indent: string, within: readonly object[]): string => {
  let value = plain(raw);
  if (value !== null && typeof value === "object" && typeof (value as { toJSON?: unknown }).toJSON === "function")
    value = plain((value as { toJSON: () => unknown }).toJSON());
  const one = scalar(value);
  if (one !== null) return one;
  const of = value as object;
  if (within.includes(of)) throw new Error("it holds itself");
  const [inner, all] = [`${indent}  `, [...within, of]];
  if (Array.isArray(of)) {
    const items = of.map((item) => written(item, inner, all));
    if (items.length === 0) return "[]";
    return of.every((item) => scalar(plain(item)) !== null) ? `[${items.join(", ")}]` : `[\n${items.map((item) => inner + item).join(",\n")}\n${indent}]`;
  }
  const entries = Object.entries(of);
  if (entries.length === 0) return "{}";
  return `{\n${entries.map(([key, item]) => `${inner}${JSON.stringify(key)}: ${written(item, inner, all)}`).join(",\n")}\n${indent}}`;
};

export const rawText = (value: unknown): string => {
  let text: string;
  try {
    text = written(value, "", []);
  } catch {
    text = String(value);
  }
  const lines = text.split("\n");
  return lines.length <= MAX_LINES ? text : `${lines.slice(0, MAX_LINES).join("\n")}\n… ${lines.length - MAX_LINES} lines more`;
};
