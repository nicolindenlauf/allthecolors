/** Pipelines: the encoding of the library a palette is made in, and the conversions of the library
 * into it (the seeds) and out of it (to a view's output). */
import { widget } from "@nico.lindenlauf/corollary";
import type { HopChoice } from "../../science/encodings/index.ts";
import { viewHalts, workingHalts } from "../../science/pipeline.ts";
import { CITE, NAME, NOTE, type Family } from "../family.ts";
import { haltsAt, throughViews } from "../halts.ts";
import type { Node } from "../schema.ts";
import { chosenConversion, conversionSetting } from "./conversions.ts";
import { viewInputs } from "./views.ts";

/** A pipeline: the ids of the encoding it works in and of its conversions. */
export type Pipeline = { name: string; note: string; working: string; input: string; output: string };
/** A pipeline's entries others read: what it chooses, and its conversions' operators. */
export type PipelineEntries = { working: string; input: string; output: string; inputChoice: HopChoice; outputChoice: HopChoice };

/** Its conversions: into its working encoding, and out of it. */
const CONVERSIONS = [
  { id: "input", entry: "inputChoice", part: { hop: "input", to: "working" }, start: "relative-unmapped" },
  { id: "output", entry: "outputChoice", part: { hop: "output", from: "working" }, start: "relative-css4" },
] as const;

const SETTINGS: readonly Node[] = [
  NAME,
  {
    id: "working",
    name: { standard: "Working encoding", aces: "Working space", resolve: "Timeline Color Space" },
    note: "The colour image encoding of the library the palette is made in: the seeds are converted into it, the formula works on its numbers, and the output conversion starts from it. Its luminances are its own: for other ones, a copy of it changed.",
    type: { is: "item", family: "encodings" },
    default: "dwg-di",
  },
  ...CONVERSIONS.map(({ id, part, start }) => conversionSetting(id, part.hop, start)),
  NOTE,
  CITE,
];

export const pipelines: Family<null, Pipeline> = {
  id: "pipelines",
  title: "Pipelines",
  singular: "pipeline",
  structure: () => null,
  settings: () => SETTINGS,
  value: (item) => ({
    name: String(item.name),
    note: String(item.note),
    working: String(item.working),
    input: String(item.input),
    output: String(item.output),
  }),
  // Its working encoding's, and those of every view through it (what of them its settings give).
  halts: {
    reads: ["encodings", "conversions", "generators", "views", "pipelines"],
    of: (item, library, id) => {
      const pipeline = pipelines.value(item);
      const working = library.encodings?.[pipeline.working]?.encoding;
      if (working === undefined) return [];
      const own = haltsAt(workingHalts(working), { working: ["working"] });
      const through = throughViews(
        library,
        (view) => view.pipeline === id,
        (view) => {
          const inputs = viewInputs(view, pipeline, library);
          return inputs === undefined ? [] : haltsAt(viewHalts(inputs), { working: ["working"], input: ["input"], outputChoice: ["output"] });
        },
        own,
      );
      return [...own, ...through];
    },
  },
  // Its working encoding and its conversions.
  autoName: ({ working, input, output }, nameOf) => {
    const called = (family: "encodings" | "conversions", id: string) => nameOf(family, id) ?? `${id} (gone)`;
    return `${called("encodings", working)}, in ${called("conversions", input)}, out ${called("conversions", output)}`;
  },
  // After each conversion it chooses, that conversion's operators.
  entries: ({ widget: id, ids }, settings) => {
    const own = widget<PipelineEntries>(id);
    return settings.flatMap((entry) => {
      const conversion = CONVERSIONS.find((each) => each.id === entry.id);
      return conversion === undefined ? [entry] : [entry, chosenConversion(conversion.entry, conversion.part, ids("conversions"), own.get(conversion.id))];
    });
  },
};
