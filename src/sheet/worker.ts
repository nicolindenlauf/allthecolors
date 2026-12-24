import { runWorker, WORKER_DEFAULTS } from "@nico.lindenlauf/corollary/worker";
import { SHARED } from "./sheet.ts";

// The sheet, calculated in this worker.
runWorker({ ...WORKER_DEFAULTS, ...SHARED });
