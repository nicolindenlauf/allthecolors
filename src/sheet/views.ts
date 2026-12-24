/**
 * The Views table: a row per view, its columns the stages of its pipeline, each reading the view (its
 * widget: what it chooses, its inputs), and the generator, pipeline and output encoding it chooses, by
 * the ids in hidden columns (a widget of a family is picked by a column of the row; the view's card
 * shows what it chooses). Under each view, a row per step of a conversion (chromatic adaptation,
 * viewing condition compensation, tone mapping, gamut mapping): in each column a conversion makes,
 * what that step did there, read off the view's stage. A step's row chooses no view (its id names
 * none), so what reads a view's widgets is none there.
 */
import { col, data, defineTable, fixedRows, formula, maybe, parent, widget, type ColumnDef } from "@nico.lindenlauf/corollary";
import { DIAGRAMS } from "../diagrams/registry.ts";
import { settingsOf } from "../library/families.ts";
import type { DiagramEntries } from "../library/families/diagrams.ts";
import type { GeneratorEntries } from "../library/families/generators.ts";
import type { PipelineEntries } from "../library/families/pipelines.ts";
import type { ViewEntries } from "../library/families/views.ts";
import { familyScope } from "../library/paths.ts";
import { leavesOf, type FamilyId } from "../library/schema.ts";
import { linkOf } from "../library/values.ts";
import { STEP_IDS, type Encoding, type StepId } from "../science/encodings/index.ts";
import type { Stage } from "../science/pipeline.ts";
import { DOCS, type DocKey } from "./docs.ts";
import { doc, itemChosen, science, widgetIdOf } from "./refs.ts";
import type { Structure, StructureItem } from "./structure.ts";
import { yourDisplay } from "./widgets.ts";

export const VIEWS_TABLE = "views";
/** A view's row, or a step's under it (made by the view's, see `steps`). */
export type ViewRow = { id: string; name: string; order: number; step?: StepId };

/** The rows under a view: a step of a conversion each, in the conversions' order. */
const STEP_ROWS: ViewRow[] = STEP_IDS.map((step, order) => ({ id: step, name: DOCS[step].title, order, step }));

export const viewsTable = (structure: Structure) => {
  const rows: ViewRow[] = structure.views.map(({ id, name }, order) => ({ id, name, order }));
  /** The widget of a family's item a column names, by its id (see itemChosen). */
  const chosen = <V>(family: FamilyId, title: string, column: string) =>
    itemChosen<V>(
      family,
      structure[family].map(({ id }) => id),
      title,
      col<string>(column),
    );
  const view = chosen<ViewEntries>("views", "View", "id");
  const gen = chosen<GeneratorEntries>("generators", "Generator", "generator");
  const pipe = chosen<PipelineEntries>("pipelines", "Pipeline", "pipeline");
  const out = chosen<{ encoding: Encoding }>("encodings", "Output", "output");
  // The encodings of the library the pipeline works in and the seeds are in: by the columns naming them.
  const working = chosen<{ encoding: Encoding }>("encodings", "Working encoding", "working");
  const seedsIn = chosen<{ encoding: Encoding }>("encodings", "Seeds' encoding", "seedsIn");

  const stage = (column: string) => col<Stage>(column);
  const row = (path: string) => ({ source: "library: views", path: [path] });

  /** A stage a conversion makes: on a view's row, `made` (a formula); on a step's row under it, what
   * that step did there, read off the view's. */
  const conversion = (id: DocKey & string, made: Pick<ColumnDef, "reads" | "formula">): ColumnDef => ({
    id,
    kind: "stage",
    meta: doc(id),
    ...formula(
      { made: parent(col<Stage>(id)), step: data(row("step"), (v: ViewRow) => v.step), stepView: science.get("stepView") },
      ({ made, step, stepView }) => stepView(made, step),
    ),
    nested: made,
  });

  const choices = new Map(leavesOf(settingsOf("views", null)).map(({ path, setting }) => [path, setting]));
  /** The id of what the view chooses, as its widget has it: hidden, as its card shows the choice. */
  const choice = (path: "generator" | "pipeline" | "output"): ColumnDef => ({
    id: path,
    kind: "text",
    autoHidden: true,
    meta: { title: choices.get(path)!.name.standard },
    ...formula({ chosen: view.get(path) }, ({ chosen }) => chosen),
  });
  /** A diagram of the library: its type's calculation, with its settings (its widget's), of the
   * encodings the view is in and its output's colours. */
  const diagram = ({ id, name, structure }: StructureItem): ColumnDef => {
    const own = widget<DiagramEntries>(widgetIdOf("diagrams", id));
    const block = DIAGRAMS.get((structure as { type: string }).type);
    return {
      id: `diagram-${id}`,
      kind: "diagram",
      meta: {
        title: name || block?.name.standard || "Diagram",
        note: [block?.definition, block?.legend].filter(Boolean).join(" "),
        sources: block?.cite.map(linkOf),
        item: { family: "diagrams", id },
      },
      ...formula(
        {
          input: seedsIn.get("encoding"),
          palette: stage("palette"),
          shown: stage("encoded"),
          type: own.get("type"),
          settings: own.get("settings"),
          diagram: science.get("diagram"),
        },
        ({ input, palette, shown, type, settings, diagram }) => diagram(type, { input, working: palette.encoding, shown }, settings),
      ),
    };
  };

  return defineTable<ViewRow>({
    id: VIEWS_TABLE,
    links: true,
    meta: { title: "Views", note: "A row per comparison: a generator through a pipeline to an output encoding, stage by stage.", key: familyScope("views") },
    rows: fixedRows(rows),
    ids: "id",
    labels: "name",
    sortedBy: "order",
    // A view's steps start closed, and stay in their order however the table is sorted.
    expanded: false,
    keepChildOrder: (row) => row.step === undefined,
    columns: [
      { id: "id", kind: "text", autoHidden: true, meta: { title: "Id" }, ...formula({ id: data(row("id"), (v: ViewRow) => v.id) }, ({ id }) => id) },
      { id: "name", kind: "text", meta: { title: "View" }, ...formula({ name: data(row("name"), (v: ViewRow) => v.name) }, ({ name }) => name) },
      {
        id: "order",
        kind: "int",
        autoHidden: true,
        meta: { title: "Order" },
        ...formula({ order: data(row("order"), (v: ViewRow) => v.order) }, ({ order }) => order),
      },
      {
        id: "steps",
        kind: "rows",
        autoHidden: true,
        meta: doc("steps"),
        // The steps' rows are the same under every view: imported on purpose, an arrow to them would say nothing.
        imports: ["STEP_ROWS"],
        ...formula({ step: maybe(data(row("step"), (v: ViewRow) => v.step ?? null)) }, ({ step }) => (step === null ? STEP_ROWS : [])),
      },
      // The ids of what the view chooses, and of the encodings its pipeline works in and its seeds are
      // in (the working one, where the view names none): what picks their widgets.
      choice("generator"),
      choice("pipeline"),
      choice("output"),
      {
        id: "working",
        kind: "text",
        autoHidden: true,
        meta: { title: "Working encoding" },
        ...formula({ working: pipe.get("working") }, ({ working }) => working),
      },
      {
        id: "seedsIn",
        kind: "text",
        autoHidden: true,
        meta: { title: "Seeds' encoding" },
        ...formula({ own: maybe(view.get("seedsIn")), working: col<string>("working") }, ({ own, working }) => own ?? working),
      },
      // Grouped by the encoding each stage is in: the seeds', the working one, the output, your display's.
      {
        id: "input",
        meta: { title: "Input", note: "In the seeds' encoding: the view's, or else the working one." },
        columns: [
          {
            id: "seeds",
            kind: "stage",
            meta: doc("seedStage"),
            ...formula(
              { seeds: view.get("seeds"), encoding: seedsIn.get("encoding"), declaration: gen.get("declaration"), seedsStage: science.get("seedsStage") },
              ({ seeds, encoding, declaration, seedsStage }) => seedsStage(seeds, encoding, declaration),
            ),
          },
        ],
      },
      {
        id: "working-encoding",
        meta: { title: "Working", note: "In the pipeline's working encoding." },
        columns: [
          conversion(
            "intoWorking",
            formula(
              { seeds: stage("seeds"), working: working.get("encoding"), input: pipe.get("inputChoice"), intoWorking: science.get("intoWorking") },
              ({ seeds, working, input, intoWorking }) => intoWorking(seeds, working, input),
            ),
          ),
          {
            id: "palette",
            kind: "stage",
            meta: doc("palette"),
            ...formula(
              {
                seeds: stage("intoWorking"),
                compiled: gen.get("compiled"),
                requires: gen.get("requires"),
                params: view.get("params"),
                working: working.get("encoding"),
                output: out.get("encoding"),
                choice: pipe.get("outputChoice"),
                runPalette: science.get("runPalette"),
              },
              ({ seeds, compiled, requires, params, working, output, choice, runPalette }) =>
                runPalette(compiled, requires, seeds, params, working, { encoding: output, choice }),
            ),
          },
        ],
      },
      {
        id: "output-encoding",
        meta: { title: "Output", note: "In the output encoding the view chooses." },
        columns: [
          conversion(
            "encoded",
            formula(
              { palette: stage("palette"), choice: pipe.get("outputChoice"), output: out.get("encoding"), intoOutput: science.get("intoOutput") },
              ({ palette, choice, output, intoOutput }) => intoOutput(palette, choice, output),
            ),
          ),
          {
            id: "deltaE",
            kind: "deltas",
            meta: doc("deltaE"),
            ...formula({ asked: stage("palette"), shown: stage("encoded"), deltas: science.get("deltas") }, ({ asked, shown, deltas }) => deltas(asked, shown)),
          },
        ],
      },
      {
        id: "your-display",
        meta: { title: "Your display", note: "In your display's encoding, as it is." },
        columns: [
          conversion(
            "onYourDisplay",
            formula(
              {
                encoded: stage("encoded"),
                display: yourDisplay.get("encoding"),
                conversion: yourDisplay.get("choice"),
                displayStage: science.get("displayStage"),
              },
              ({ encoded, display, conversion, displayStage }) => displayStage(encoded, display, conversion),
            ),
          ),
        ],
      },
      // The library's diagrams, in its order: of every encoding the view is in, and your display.
      ...structure.diagrams.map(diagram),
    ],
  });
};
