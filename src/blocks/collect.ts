/**
 * The building blocks of a kind, found by their files: each a file in its kind's folder, its default
 * export the block (define.ts). A folder's other files (what several of its blocks share) have no
 * default export and are left out. A block's file is named by its id, so two of a kind can't share
 * one: checked as the app loads.
 */
import type { Block } from "./define.ts";

/** What import.meta.glob gives for a kind's folder. */
export type Files<T> = Record<string, { default?: T }>;

/** The blocks of a kind. */
export type Registry<T extends Block> = {
  /** In menu order. */
  all: readonly T[];
  ids: readonly string[];
  get: (id: unknown) => T | undefined;
  /** The one of an id; throws where there is none. */
  of: (id: unknown) => T;
};

/** `offers`: what a block's file brings, where that isn't the block alone. */
export const collect = <T extends Block, R extends T = T>(
  kind: string,
  files: Files<T>,
  offers: (block: T) => readonly R[] = (block) => [block as R],
): Registry<R> => {
  const blocks = Object.entries(files).flatMap(([path, { default: block }]) => {
    if (block === undefined) return [];
    // "./primaries/p3.ts" is p3, as is "./diagram/wheel/index.ts" wheel.
    const named = /([^/]+?)(?:\/index)?\.tsx?$/.exec(path)![1];
    if (named !== block.id) throw new Error(`The ${kind} ${JSON.stringify(block.id)} is in ${path}: name the file by its id`);
    return offers(block);
  });
  blocks.sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || a.id.localeCompare(b.id));
  const byId = new Map(blocks.map((block) => [block.id, block]));
  const get = (id: unknown) => (typeof id === "string" ? byId.get(id) : undefined);
  return {
    all: blocks,
    ids: blocks.map((block) => block.id),
    get,
    of: (id) => {
      const block = get(id);
      if (block === undefined) throw new Error(`No ${kind} ${JSON.stringify(id)}`);
      return block;
    },
  };
};
