/** The control each type of value is set with. A type without one doesn't compile. */
import type { ComponentType } from "react";
import type { ValueType } from "../../library/schema.ts";
import { ChoiceControl, ItemControl } from "./choice.tsx";
import type { ControlProps } from "./control.ts";
import { CurveControl } from "./curve.tsx";
import { NumberControl } from "./number.tsx";
import { SeedControl } from "./seed.tsx";
import { SourcesControl } from "./sources.tsx";
import { CodeControl, LinesControl, RulesControl, TextControl } from "./text.tsx";

type Controls = { [Is in ValueType["is"]]: ComponentType<ControlProps<Is>> };
const CONTROLS: Controls = {
  text: TextControl,
  lines: LinesControl,
  formula: CodeControl as Controls["formula"],
  definition: CodeControl as Controls["definition"],
  rules: RulesControl,
  number: NumberControl,
  choice: ChoiceControl,
  item: ItemControl,
  seed: SeedControl,
  curve: CurveControl,
  sources: SourcesControl,
};
export const controlOf = (is: ValueType["is"]) => CONTROLS[is] as ComponentType<ControlProps>;
