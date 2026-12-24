/**
 * What settings are drawn in: the item they are of, and how they are written. A form is an item of the
 * library, or your display's settings; every setting drawn in one reads the rest of its item from it
 * (what greys it, locks it, stands in for it).
 */
import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import type { Change, Encodings } from "../../library/advice.ts";
import { definitionOf } from "../../library/families.ts";
import type { Item } from "../../library/family.ts";
import type { Halts } from "../../library/halts.ts";
import { keyOf } from "../../library/paths.ts";
import { at, type ConversionPart, type FamilyId } from "../../library/schema.ts";
import { DISPLAY_HALTS, DISPLAY_SCOPE, displayKey } from "../../sheet/display-settings.ts";
import { displayItem, displayKept, writeSettings } from "../../sheet/settings.ts";
import { itemNow, scopesOfItem } from "../../library/store.ts";
import { useItem, useMade } from "../kept.ts";

export type Form = {
  /** Its own values, nested; unset ones null. */
  item: Item;
  /** The same as kept, where a setting may be left unset its value and whether it is ignored
   * (values.ts Ignorable). Without it, leaving a setting unset doesn't keep its value. */
  kept?: Item;
  /** Writes settings of it, as one change (the one set first). */
  write: (changes: readonly Change[]) => void;
  /** Whose they are, said with each one's name to assistive tech. */
  label?: string;
  /** The item of the library it is, where it is one. */
  of?: { family: FamilyId; id: string };
  /** What stops the calculations reading it, where that is said (halts.ts). */
  halts?: Halts;
};

const FormContext = createContext<Form | null>(null);
/** Draws settings in a form, whatever the one around it. */
export const InForm = ({ form, children }: { form: Form; children: ReactNode }) => <FormContext.Provider value={form}>{children}</FormContext.Provider>;
export const useForm = (): Form => {
  const form = useContext(FormContext);
  if (form === null) throw new Error("A setting is drawn outside a form");
  return form;
};

/** An item of the library as a form, or your display's settings; null where the item is gone: the sheet
 * it was in stays drawn until the one without it has opened, so what shows an item draws nothing then. */
export const useFormOf = (of: { family: FamilyId; id: string } | "display"): Form | null => {
  const [family, id] = of === "display" ? [] : [of.family, of.id];
  const scopes = family === undefined ? [DISPLAY_SCOPE] : scopesOfItem(family, id!);
  const item = useMade(scopes, () => (family === undefined ? displayItem() : itemNow(family, id!)?.item));
  const kept = useMade(scopes, () => (family === undefined ? displayKept() : itemNow(family, id!)?.kept));
  return useMemo(() => {
    if (item === undefined) return null;
    const keyAt = (path: string) => (family === undefined ? displayKey(path) : keyOf(family, id!, path));
    return {
      item,
      kept,
      write: (changes) => writeSettings(changes.map(([path, value]) => [keyAt(path), value])),
      ...(family === undefined ? { halts: DISPLAY_HALTS } : { of: { family, id: id! }, halts: definitionOf(family).halts }),
    };
  }, [item, kept, family, id]);
};

/** The encodings of the library a conversion an item shows is judged by: those it goes between, where
 * the item names them (a pipeline's working encoding, your display's). */
export const useEncodingsOf = (part: ConversionPart, item: Item): Encodings => {
  const named = (end: "from" | "to"): string | undefined => {
    const path = part[end];
    const there = path === undefined ? undefined : at(item, path);
    return typeof there === "string" ? there : undefined;
  };
  const [from, to] = [named("from"), named("to")];
  const [ofFrom, ofTo] = [useItem("encodings", from)?.value.encoding, useItem("encodings", to)?.value.encoding];
  return useCallback((id) => (id === from ? ofFrom : id === to ? ofTo : undefined), [from, to, ofFrom, ofTo]);
};
