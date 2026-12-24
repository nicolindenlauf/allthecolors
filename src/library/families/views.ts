/** Views: one comparison each, a generator through a pipeline to an output encoding, and what the
 * generator's formula is given: its seeds, in their encoding (the input), and its parameters, as
 * the formula declares them. */
import { formula, maybe, widget } from "@nico.lindenlauf/corollary";
import { declared, type ParamDecl, type ParamValue, type SeedDecl } from "../../formulas/index.ts";
import { NEUTRAL_GREY, numbersText, seedValueOf } from "../../science/colour.ts";
import { MONOTONE_CUBIC } from "../../science/curve.ts";
import type { Numbers } from "../../science/chain/chain.ts";
import { viewHalts, type SeedValues, type ViewInputs } from "../../science/pipeline.ts";
import { DOCS } from "../../sheet/docs.ts";
import { doc, entryOf, widgetIdOf, type StandIn } from "../../sheet/refs.ts";
import { CITE, NAME, NOTE, type Family } from "../family.ts";
import { haltsAt } from "../halts.ts";
import { at, type FamilyId, type Node, type Setting } from "../schema.ts";
import type { ItemRule } from "../values.ts";
import type { Library } from "../families.ts";
import type { Pipeline } from "./pipelines.ts";

export type View = {
  name: string;
  note: string;
  generator: string;
  pipeline: string;
  /** The encoding it outputs to. */
  output: string;
  /** The encoding its seeds are in; null: the pipeline's working encoding. */
  seedsIn: string | null;
  /** What it sets itself: a seed left out is grey, a parameter the formula's default. */
  own: { seeds: Record<string, Numbers>; params: Record<string, ParamValue> };
};
/** A view's entries the stages read: its seeds' numbers (null: left unset), and every parameter its
 * generator's formula declares (each the formula's default while unset). */
export type ViewEntries = {
  generator: string;
  pipeline: string;
  output: string;
  seedsIn: string | null;
  seeds: SeedValues;
  params: Record<string, ParamValue>;
};

/** What a view's stages read before any colour, through a pipeline (its own, or one being changed),
 * from the library; undefined where something it names isn't there (a choice of an item that isn't
 * goes back to its default: store.ts releaseChoices). */
export const viewInputs = (view: View, pipeline: Pipeline | undefined, library: Partial<Library>): ViewInputs<ItemRule> | undefined => {
  const encoding = (id: string | undefined) => (id === undefined ? undefined : library.encodings?.[id]?.encoding);
  const conversion = (id: string | undefined) => (id === undefined ? undefined : library.conversions?.[id]?.choice);
  const [rules, working, seedsIn, output, input, outputChoice] = [
    library.generators?.[view.generator]?.requires,
    encoding(pipeline?.working),
    encoding(view.seedsIn ?? pipeline?.working),
    encoding(view.output),
    conversion(pipeline?.input),
    conversion(pipeline?.output),
  ];
  return rules === undefined || working === undefined || seedsIn === undefined || output === undefined || input === undefined || outputChoice === undefined
    ? undefined
    : { seeds: view.own.seeds, seedsIn, working, input, rules, output, outputChoice };
};

/** What its generator's formula declares that its settings are made from: not its defaults, which
 * are values. */
type Structure = { generator: string; seeds: SeedDecl[]; params: Omit<ParamDecl, "default">[] };

const chosen = (id: string, family: FamilyId, name: string, note: string): Setting => ({ id, name: { standard: name }, note, type: { is: "item", family } });

const SEEDS_IN: Setting = {
  id: "seedsIn",
  name: { standard: "Seeds' encoding", resolve: "Input Color Space" },
  note: "The colour image encoding of the library the seeds' numbers are in, one for them all, as an image's colours share one: the input conversion brings them into the working encoding. A change keeps their numbers: other light, as another input colour space reads a clip's.",
  type: { is: "item", family: "encodings" },
  unset: { label: "the working encoding", means: "The pipeline's working encoding: the input conversion leaves the seeds as they are." },
};
const SEED_NOTE =
  "A colour the formula starts from: its numbers in the seeds' encoding, typed, picked (click its swatch), or taken in as any colour a seed's text (\"oklch 0.7 0.15 30\") or CSS names, the same look in the seeds' encoding.";
const GREY = { label: "grey", means: NEUTRAL_GREY.definition, cite: NEUTRAL_GREY.cite };
const DEFAULT = { label: "the formula's", means: "The default the formula declares, following it as it changes." };

/** The settings of what a view gives its generator's formula: the seeds' encoding and each seed, then
 * each parameter (N, how many colours, last). Every view has the seeds' encoding, whatever its
 * formula declares; a group of none is left out: a formula that can't be read yet has no seeds or
 * parameters to give, and says why where it is run. */
const inputSettings = ({ seeds, params }: Structure): Node[] => [
  SEEDS_IN,
  ...(seeds.length === 0
    ? []
    : [
        {
          id: "seeds",
          name: { standard: "Seeds" },
          settings: seeds.map(({ name, note }): Setting => ({
            id: name,
            name: { standard: name },
            note: note ?? SEED_NOTE,
            type: { is: "seed" },
            unset: GREY,
          })),
        },
      ]),
  ...(params.length === 0
    ? []
    : [
        {
          id: "params",
          name: { standard: "Parameters" },
          settings: params.map(({ name, kind, min, max, step, whole, note }): Setting => ({
            id: name,
            name: { standard: name },
            note: note ?? (kind === "curve" ? DOCS.curveParam.note : "A parameter the formula declares."),
            type:
              kind === "curve"
                ? { is: "curve" }
                : { is: "number", min: min ?? undefined, max: max ?? undefined, step: step ?? undefined, ...(whole ? { whole: true } : {}) },
            ...(kind === "curve" ? { tex: DOCS.curveParam.tex, cite: MONOTONE_CUBIC.cite } : {}),
            unset: DEFAULT,
          })),
        },
      ]),
];

export const views: Family<Structure, View> = {
  id: "views",
  title: "Views",
  singular: "view",
  structure: (item, library) => {
    const generator = String(item("generator"));
    const text = library("generators", generator)?.("formula");
    const declaration = typeof text === "string" ? declared(text) : null;
    return { generator, seeds: declaration?.seeds ?? [], params: (declaration?.params ?? []).map(({ default: _, ...param }) => param) };
  },
  settings: (structure) => [
    NAME,
    chosen("generator", "generators", "Generator", "The formula whose palette it shows."),
    chosen("pipeline", "pipelines", "Pipeline", "The working encoding the palette is made in, and the conversions into it and out of it."),
    chosen("output", "encodings", "Output", "The encoding the palette goes out to: its colour space, its gamut, its medium."),
    ...inputSettings(structure ?? { generator: "", seeds: [], params: [] }),
    NOTE,
    CITE,
  ],
  // Its stages' halts: what it chooses, and what that chooses (its pipeline's encoding and conversions).
  halts: {
    reads: ["generators", "pipelines", "encodings", "conversions"],
    of: (item, library) => {
      const view = views.value(item);
      const inputs = viewInputs(view, library.pipelines?.[view.pipeline], library);
      return inputs === undefined
        ? []
        : haltsAt(viewHalts(inputs), {
            // Left unset, the seeds' encoding is the pipeline's working one.
            seedsIn: view.seedsIn === null ? ["seedsIn", "pipeline"] : ["seedsIn"],
            working: ["pipeline"],
            input: ["pipeline"],
            rules: ["generator"],
            output: ["output"],
            outputChoice: ["pipeline"],
          });
    },
  },
  value: (item) => {
    const given = (group: string) =>
      Object.entries((at(item, group) ?? {}) as Record<string, unknown>).filter(([, value]) => value !== null && value !== undefined);
    return {
      name: String(item.name),
      note: String(item.note),
      generator: String(item.generator),
      pipeline: String(item.pipeline),
      output: String(item.output),
      seedsIn: typeof item.seedsIn === "string" ? item.seedsIn : null,
      own: {
        seeds: Object.fromEntries(given("seeds").flatMap(([name, value]) => (seedValueOf(value) === null ? [] : [[name, seedValueOf(value)!]]))),
        params: Object.fromEntries(given("params")) as Record<string, ParamValue>,
      },
    };
  },
  // What it compares, as that is called (an id no longer in the library: as itself, gone), and what it
  // sets of its own.
  autoName: ({ generator, pipeline, output, seedsIn, own }, nameOf) => {
    const called = (family: FamilyId, id: string) => nameOf(family, id) ?? `${id} (gone)`;
    const set = [
      ...(seedsIn === null ? [] : [`seeds in ${called("encodings", seedsIn)}`]),
      ...Object.entries(own.seeds).map(([name, coords]) => `${name} ${numbersText(coords)}`),
      ...Object.entries(own.params).map(([name, v]) => `${name} ${typeof v === "object" ? `a curve of ${v.length} points` : v}`),
    ].join(", ");
    return `${called("generators", generator)} → ${called("pipelines", pipeline)} → ${called("encodings", output)}${set ? ` (${set})` : ""}`;
  },
  // Its seeds' numbers and its parameters together.
  entries: ({ widget: id, structure: { seeds, params } }, settings) => {
    const own = widget<Record<string, unknown>>(id);
    // A seed left unset is none (grey: seedsStage), given as such; a parameter has its default.
    const record = (group: "seeds" | "params", names: string[]) => ({
      id: group,
      kind: "record" as const,
      meta: doc(group),
      ...formula(
        Object.fromEntries(
          names.map((name) => {
            const read = own.get(entryOf(`${group}/${name}`));
            return [name, group === "seeds" ? maybe(read) : read];
          }),
        ),
        (values) => values,
      ),
    });
    return [
      ...settings,
      record(
        "seeds",
        seeds.map(({ name }) => name),
      ),
      record(
        "params",
        params.map(({ name }) => name),
      ),
    ];
  },
  // A parameter left unset: the default its generator's formula declares.
  standIn: ({ structure }, path): StandIn | null => {
    const [group, name] = path.split("/");
    if (group !== "params") return null;
    return {
      from: widget<{ declaration: unknown }>(widgetIdOf("generators", structure.generator)).get("declaration"),
      take: (d: { params: ParamDecl[] }) => d.params.find((p) => p.name === name)?.default,
      code: `inherited.params.find((p) => p.name === "${name}").default`,
    };
  },
};
