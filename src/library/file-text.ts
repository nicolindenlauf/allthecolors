/** A library file as text: JSON, an object's properties a line each, a list on one line where it is
 * short (a seed's numbers, a curve's points, a source). */
const WIDTH = 120;

const flat = (value: unknown): string =>
  Array.isArray(value)
    ? `[${value.map(flat).join(", ")}]`
    : typeof value === "object" && value !== null
      ? `{ ${Object.entries(value)
          .map(([key, v]) => `${JSON.stringify(key)}: ${flat(v)}`)
          .join(", ")} }`
      : JSON.stringify(value);
/** Whether a value reads on one line: no object of objects, no text of its own lines. */
const inline = (value: unknown): boolean =>
  typeof value !== "object" ||
  value === null ||
  (Array.isArray(value)
    ? value.every((v) => typeof v !== "string" && inline(v))
    : Object.values(value).every((v) => typeof v !== "object" || v === null || (Array.isArray(v) && inline(v))));

const text = (value: unknown, indent: string, top: boolean): string => {
  if (typeof value !== "object" || value === null) return JSON.stringify(value);
  const line = flat(value);
  if (!top && inline(value) && indent.length + line.length <= WIDTH) return line;
  const deeper = `${indent}  `;
  const parts = Array.isArray(value)
    ? value.map((v) => text(v, deeper, false))
    : Object.entries(value).map(([key, v]) => `${JSON.stringify(key)}: ${text(v, deeper, false)}`);
  const [open, close] = Array.isArray(value) ? "[]" : "{}";
  return parts.length === 0 ? open + close : `${open}\n${parts.map((part) => deeper + part).join(",\n")}\n${indent}${close}`;
};
export const fileText = (file: object): string => `${text(file, "", true)}\n`;
