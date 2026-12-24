/**
 * The engine on the page: the sheet's shared config, the app's templates, and the calculation
 * workers (one script, Vite's worker URL).
 */
import { createEngine, PAGE_DEFAULTS, type PageConfig } from "@nico.lindenlauf/corollary";
import { SHARED } from "../sheet/sheet.ts";
import workerUrl from "../sheet/worker.ts?worker&url";
import { TEMPLATES } from "./templates.tsx";

export const PAGE_CONFIG: PageConfig = {
  ...PAGE_DEFAULTS,
  ...SHARED,
  dev: import.meta.env.DEV,
  templates: TEMPLATES,
  workers: {
    ...PAGE_DEFAULTS.workers,
    url: workerUrl,
    // How long one part of a calculation may take, in milliseconds.
    timeLimit: { get: () => 20_000, subscribe: () => () => {} },
    setup: null,
  },
};

export const engine = createEngine(PAGE_CONFIG);
