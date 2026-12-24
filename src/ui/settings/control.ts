/** What a control is handed: one per type of value (controls.tsx). */
import type { Advice } from "../../library/advice.ts";
import type { ValueType } from "../../library/schema.ts";

export type ControlProps<Is extends ValueType["is"] = ValueType["is"]> = {
  type: Extract<ValueType, { is: Is }>;
  /** The setting's name, for assistive tech. */
  label: string;
  /** Its own value (kept, where it is ignored) or, while it is unset, what stands in for it; undefined
   * where nothing does, or it isn't known yet. Changing it sets one of its own. */
  value: unknown;
  /** How each option would do (advice.ts). */
  options: Advice["options"];
  /** What the calculations take for it as it is, where its item says (advice.ts). */
  taken?: unknown;
  /** Enters a value; one the setting doesn't take is said to be none. Leaving it unset is the
   * setting's button (setting.tsx). */
  enter: (value: unknown) => void;
};
