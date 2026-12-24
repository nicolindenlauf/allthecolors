/**
 * What the browser keeps, on the page: each component follows what it shows, no wider. A setting's
 * own value is tare's useRead. What is made of several (an item, a name, whether anything differs)
 * is useMade, of the scopes it is made of: rendered again only where it comes out different.
 */
import { tare } from "@nico.lindenlauf/tare";
import { useCallback, useSyncExternalStore } from "react";
import type { FamilyId } from "../library/schema.ts";
import { autoNameNow, differs, familyNow, itemNow, libraryOf, nameNow, scopesOfFamily, scopesOfItem, type HeldItem } from "../library/store.ts";

/** What `make` gives of settings in `scopes`, made again as any of them changes (it gives the same
 * object, or an equal value, while that comes out the same). */
export const useMade = <T>(scopes: readonly string[], make: () => T): T => {
  const of = JSON.stringify(scopes);
  const subscribe = useCallback(
    (onChange: () => void) => {
      const stops = (JSON.parse(of) as string[]).map((scope) => tare.subscribe(scope, onChange));
      return () => stops.forEach((stop) => stop());
    },
    [of],
  );
  return useSyncExternalStore(subscribe, make);
};

type Ids = [family: FamilyId | undefined, id: string | undefined];
const useOfItem = <T>([family, id]: Ids, make: (family: FamilyId, id: string) => T): T | undefined =>
  useMade(family === undefined || id === undefined ? [] : scopesOfItem(family, id), () =>
    family === undefined || id === undefined ? undefined : make(family, id),
  );

/** An item of the library; undefined where there is none (or none is asked for). */
export const useItem = <F extends FamilyId>(family: F | undefined, id: string | undefined): HeldItem<F> | undefined =>
  useOfItem([family, id], itemNow) as HeldItem<F> | undefined;
/** An item's name as shown, and as its values give it. */
export const useName = (...of: Ids): string | undefined => useOfItem(of, nameNow);
export const useAutoName = (...of: Ids): string | undefined => useOfItem(of, autoNameNow);
/** A family's items by name: those there, in its order, and its default ones taken out. */
export const useFamily = (family: FamilyId) => useMade(scopesOfFamily(family), () => familyNow(family));

/** The items there of some families, by id. */
export const useLibraryOf = (families: readonly FamilyId[]) => useMade(families.flatMap(scopesOfFamily), () => libraryOf(families));

/** Whether anything at one of these keys, or in one of these scopes, differs from its default. */
export const useDiffers = (...paths: (string | undefined)[]): boolean => {
  const given = paths.filter((path) => path !== undefined);
  return useMade(given, () => given.some(differs));
};
