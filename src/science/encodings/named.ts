/**
 * The value of a choice field that is no building block: it says there is none. (A field left
 * unspecified is null: its manifest says what stands in, Field.unset.)
 */
import type { Cited } from "../described.ts";
import type { Option } from "./types.ts";

/** None: unless `cite` says otherwise, as the colour model is a colour space of its own. */
export const none = (definition: string, cite: Cited = [{ source: "iso22028_1", at: "3.3, note 2" }]): Option => ({
  id: "none",
  name: { standard: "none" },
  definition,
  cite,
});
