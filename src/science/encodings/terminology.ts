/**
 * The terminologies, and texts in them. Every name is in the standard terminology; a translation
 * only where that terminology has a word of its own, else the standard one stands in. Reasons name
 * fields and options by placeholders, rendered in the viewer's terminology:
 *   {field}         the field's name
 *   {field:option}  that option's name
 *   {field=}        the name of the field's current value (the field's name without values)
 */
import { fieldOf, isFieldId, optionOf } from "./fields.ts";
import { measuredWords } from "./measured.ts";
import type { Cited } from "../described.ts";
import type { Encoding, Terminology, Texts } from "./types.ts";

export const TERMINOLOGY: Record<Terminology, { name: string; definition: string; cite: Cited }> = {
  standard: {
    name: "Standard",
    definition: "ISO 22028-1's terms, the gaps filled from CIE (colorimetry, adaptation), ITU-R (HDR) and ICC (rendering intents).",
    cite: [{ source: "iso22028_1", at: "4" }, { source: "cieIlv" }, { source: "bt2100" }, { source: "icc" }],
  },
  aces: {
    name: "ACES",
    definition: "The Academy Color Encoding System's terms.",
    cite: [{ source: "acesDocs", verify: "The ACES names the app gives are from memory, not yet checked against its documentation." }],
  },
  ocio: {
    name: "OpenColorIO",
    definition: "OpenColorIO's terms.",
    cite: [{ source: "ocio", verify: "The OpenColorIO names the app gives are from memory, not yet checked against its documentation." }],
  },
  resolve: {
    name: "DaVinci Resolve",
    definition: "DaVinci Resolve's terms, as its menus show them.",
    cite: [
      {
        source: "resolve",
        verify:
          "The Resolve names the app gives, but for the timeline luminance's and Adobe RGB's: they are from memory, not yet checked against the Resolve 20 manual.",
      },
    ],
  },
};

/** A text in a terminology: its own word, else the standard one. */
export const textIn = (texts: Texts, terminology: Terminology): string => texts[terminology] ?? texts.standard;

/** Whether a terminology has a word of its own for it. */
export const hasOwn = (texts: Texts, terminology: Terminology): boolean => terminology === "standard" || texts[terminology] !== undefined;

const PLACEHOLDER = /\{([A-Za-z]+)(?::([A-Za-z0-9-]+)|(=))?\}/g;

/** A text opening a sentence or a title: its first letter a capital, unless capitals of its own style
 * its first word (sRGB, scRGB and ΔE keep theirs). */
export const capital = (text: string): string => {
  const first = text.split(/\s/, 1)[0];
  return first === first.toLowerCase() ? text.charAt(0).toUpperCase() + text.slice(1) : text;
};

/** A reason or definition with its placeholders rendered, a name opening it capitalised as a sentence
 * opens (capital). Throws on one naming no field or option. */
export const say = (text: string, terminology: Terminology, values?: Partial<Encoding>): string => {
  const said = rendered(text, terminology, values);
  return text.startsWith("{") ? capital(said) : said;
};

const rendered = (text: string, terminology: Terminology, values?: Partial<Encoding>): string =>
  text.replace(PLACEHOLDER, (whole, field: string, option: string | undefined, current: string | undefined) => {
    if (!isFieldId(field)) throw new Error(`${whole} names no field`);
    const of = fieldOf(field);
    if (option !== undefined) {
      const named = optionOf(field, option);
      if (named === undefined) throw new Error(`${whole} names no option of ${field}`);
      return textIn(named.name, terminology);
    }
    if (current !== undefined) {
      const value = values?.[field];
      const named = typeof value === "string" ? optionOf(field, value) : undefined;
      if (named !== undefined) return textIn(named.name, terminology);
      if (typeof value === "number") return `${value}${of.unit ? ` ${of.unit}` : ""}`;
      const measured = of.measured === undefined ? null : measuredWords(value);
      if (measured !== null) return measured;
    }
    return textIn(of.name, terminology);
  });

/** Every placeholder in a text, for checking them. */
export const placeholders = (text: string): string[] => [...text.matchAll(PLACEHOLDER)].map((m) => m[0]);
