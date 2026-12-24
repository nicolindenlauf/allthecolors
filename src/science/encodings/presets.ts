/**
 * The encodings the app comes with, by id: the library's default ones (library/defaults.json), which
 * is where they are written, figures and sources. A seed's text names one ("rgb display-p3 1 0 0"),
 * and the app's own conversions start from one (CSS's colour spaces, the signal the page sends).
 */
import defaults from "../../library/defaults.json";
import { ungrouped } from "./fields.ts";
import type { Encoding } from "./types.ts";

export type Preset = { id: string; name: string; values: Encoding };

export const PRESETS: Preset[] = Object.entries(defaults.encodings).map(([id, item]) => ({ id, name: item.name, values: ungrouped(item) }));

/** A preset's values, to start an encoding from. */
export const fromPreset = (id: string): Encoding => {
  const preset = PRESETS.find((p) => p.id === id);
  if (preset === undefined) throw new Error(`No encoding ${id} among the defaults`);
  return { ...preset.values };
};
