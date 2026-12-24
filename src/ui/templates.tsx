/**
 * What draws the sheet's values, by kind (corollary's templates): a setting (its control, or its value
 * to read), a stage as swatches for the display you look at, encodings, conversions, ΔE ITP, a
 * formula's declaration and its lines written out, a diagram, the Science widget's methods with their
 * sources.
 */
import type { EditorState, ReadyCell, Templates } from "@nico.lindenlauf/corollary";
import { useMemo, type ReactNode } from "react";
import type { Functions } from "../formulas/index.ts";
import { numbersText, seedValueOf } from "../science/colour.ts";
import { isCurve } from "../science/curve.ts";
import type { Words } from "../library/advice.ts";
import { capital, stepOf, type Encoding } from "../science/encodings/index.ts";
import type { Vec3 } from "../science/linear.ts";
import { isNoticeable, lightsOf, movesOf, type Image, type Mover, type Stage, type StepView } from "../science/pipeline.ts";
import { allShownOn, drawerFor, useDisplay, type Shown, type YourDisplay } from "./display.tsx";
import { DiagramView } from "./drawings.tsx";
import { EncodingCell, HopCell } from "./encoding.tsx";
import { SourceLinks } from "./entry.tsx";
import { HdrFill } from "./hdr.tsx";
import { fmt, MOVED, SWATCH } from "./look.ts";
import { CurvePlot } from "./settings/curve.tsx";
import { SettingControl, SettingText } from "./settings/setting.tsx";
import { rawText } from "./raw.ts";
import { Tex } from "./tex.tsx";
import { useWords } from "./words.ts";

// ─────────────────────────────────────────────────────────────── settings

/** An item's setting: its control, in the form its widget's card is (settings/). */
const SettingEditor = ({ def, cell }: EditorState<"setting">) => (
  <SettingControl setting={def.meta.setting!} path={def.meta.path!} cell={def.meta.setting!.unset === undefined ? undefined : cell} />
);
const SettingCell = ({ def, value }: ReadyCell<"setting">) => <SettingText setting={def.meta.setting!} value={value} />;

// ─────────────────────────────────────────────────────────────── shared bits

// ─────────────────────────────────────────────────────────────── swatches

/** A swatch's size: small ones as large as the stages table's grid makes them (swatch-grid.ts). */
const SIZES = { sm: "size-[var(--swatch-size,18px)]", md: "size-[26px]", lg: "size-16 rounded-lg" };

/** A patch of light as your display is sent it: drawn in an HDR canvas (the PQ signal the page
 * sends), its CSS colour underneath; hatched where it can't be drawn (why: NotDrawn, under it);
 * marked where what made it moved it noticeably; `raw` as it is on hover. */
export const Patch = ({
  shown,
  raw,
  moved = false,
  size = "sm",
  label,
}: {
  shown: Shown | null;
  raw: unknown;
  moved?: boolean;
  size?: "sm" | "md" | "lg";
  label?: ReactNode;
}) => (
  <span
    className={`${SWATCH} ${SIZES[size]} ${moved ? MOVED : ""} ${shown === null ? "hatched" : ""}`}
    style={shown === null ? undefined : { background: shown.css }}
    aria-description={rawText(raw)}
  >
    {shown !== null && <HdrFill pq={shown.pq} />}
    {label !== undefined && <span className="relative z-1">{label}</span>}
  </span>
);

/** Lights in one encoding as your display shows them (its display conversion looked up once), worked
 * out again only as they or it change. */
export const useShown = (lights: readonly Vec3[], from: Encoding, display: YourDisplay): (Shown | null)[] =>
  useMemo(() => allShownOn(lights, from, display), [lights, from, display]);

/** An image's colours as your display shows them: each its light (the image's encoding decodes it)
 * through the display conversion. */
export const useImageShown = (image: Image, display: YourDisplay) =>
  useShown(
    useMemo(() => lightsOf(image), [image]),
    image.encoding,
    display,
  );

/** A stage's colours as patches, marked where what made it moved one; its numbers on hover. */
const ImagePatches = ({ stage, display }: { stage: Stage; display: YourDisplay }) => {
  const shown = useImageShown(stage, display);
  const moved = movedIn(stage);
  return stage.coords.map((coords, i) => <Patch key={i} shown={shown[i]} raw={coords} moved={moved[i]} />);
};

/** The colours as a step of a conversion left them: each its light, seen in `seenIn`, through the
 * display conversion; marked where the step moved it; its trace on hover. */
const TracePatches = ({ step, display }: { step: StepView; display: YourDisplay }) => {
  const shown = useShown(
    useMemo(() => step.traces.map((trace) => trace.light), [step]),
    step.seenIn,
    display,
  );
  return step.traces.map((trace, i) => <Patch key={i} shown={shown[i]} raw={trace} moved={isNoticeable(trace.moved)} />);
};

/** Why colours in these encodings aren't drawn: each reason their display conversion can't be made,
 * once. */
export const NotDrawn = ({ from, className = "" }: { from: readonly Encoding[]; className?: string }) => {
  const display = useDisplay();
  const why = [...new Set(from.map((e) => drawerFor(e, display).why))].filter((reason) => reason !== null);
  return why.length ? <span className={`text-far ${className}`}>Not drawn: {why.join(" · ")}</span> : null;
};

/** Which of a stage's colours something on the way into it moved noticeably. */
export const movedIn = (stage: Stage): boolean[] => {
  const moves = movesOf(stage);
  return stage.coords.map((_, i) => moves.some(({ each }) => isNoticeable(each[i])));
};
/** What moves colours on their way into a stage, by name. */
export const moverName = (mover: Mover, { of }: Words) => (mover === "stored" ? "the encoding's values" : of(stepOf(mover)!.name));
/** Which colours a mover moved noticeably (counted from 1, or all), and by how much at most. */
const movedText = (each: readonly number[]) => {
  const which = each.flatMap((moved, i) => (isNoticeable(moved) ? [i + 1] : []));
  return `moved ${which.length === each.length ? "all" : which.join(", ")} by up to ΔE ITP ${fmt(Math.max(...each), 1)}`;
};

/** A stage's column: its colours, in the row's grid (a colour in the same place in every stage), its
 * label, what moved them there, what their formula has to say of them, and why any isn't drawn. */
const Column = ({ patches, label, moves, notes = [], from }: { patches: ReactNode; label: string; moves: string[]; notes?: string[]; from: Encoding[] }) => (
  <span className="flex max-w-(--stage-width,220px) flex-col gap-0.5 text-[11px]">
    <span className="grid grid-cols-[repeat(var(--swatch-cols,auto-fill),var(--swatch-size,18px))] gap-0.5">{patches}</span>
    <span className="text-muted">{label}</span>
    {moves.length > 0 && <span className="text-near">{moves.join(" · ")}</span>}
    {notes.map((note) => (
      <span key={note} className="text-near">
        {note}
      </span>
    ))}
    <NotDrawn from={from} />
  </span>
);

/** A stage: its image, and what the conversion making it did to each colour. In a step's row, that
 * step of the conversion. */
export const StageCell = ({ value }: ReadyCell<"stage">) => ("traces" in value ? <StepCell step={value} /> : <ImageCell stage={value} />);

const ImageCell = ({ stage }: { stage: Stage }) => {
  const words = useWords();
  return (
    <Column
      patches={<ImagePatches stage={stage} display={useDisplay()} />}
      label={stage.label}
      moves={movesOf(stage).map(({ mover, each }) => capital(`${moverName(mover, words)} ${movedText(each)}`))}
      notes={stage.notes}
      from={[stage.encoding]}
    />
  );
};

/** A step of a conversion: the operator, each colour as it left it, and which it moved. */
const StepCell = ({ step }: { step: StepView }) => {
  const each = step.traces.map(({ moved }) => moved);
  return (
    <Column
      patches={<TracePatches step={step} display={useDisplay()} />}
      label={step.label}
      moves={each.some(isNoticeable) ? [capital(movedText(each))] : []}
      from={[step.seenIn]}
    />
  );
};

// ─────────────────────────────────────────────────────────────── the check

/** ΔE ITP: 1 about a just noticeable difference. */
export const deltaClass = (v: number) => (v < 1 ? "text-ok" : v < 5 ? "text-near" : "text-far");

export const DeltasCell = ({ value }: ReadyCell<"deltas">) => {
  const d = value;
  const worst = d.each.length ? Math.max(...d.each) : 0;
  return (
    <span className="flex flex-col">
      <span className={deltaClass(worst)}>max {fmt(worst, 1)}</span>
      {d.closest && (
        <small>
          closest pair {fmt(d.closest.delta, 1)} ({d.closest.pair[0] + 1}, {d.closest.pair[1] + 1})
        </small>
      )}
    </span>
  );
};

// ─────────────────────────────────────────────────────────────── formulas

export const DeclarationCell = ({ value: d }: ReadyCell<"declaration">) => (
  <span>
    seeds {d.seeds.map((s) => s.name).join(", ")}
    {d.params.length > 0 && ` · parameters ${d.params.map((p) => p.name).join(", ")}`}
  </span>
);

const Code = ({ code }: { code: string }) => (
  <details>
    <summary className="text-xs text-muted">code</summary>
    <pre className="max-h-80 overflow-auto rounded-md bg-panel-2 px-2 py-1.5">{code}</pre>
  </details>
);

const codeOf = (value: unknown): string => {
  if (value && typeof value === "object" && "code" in value) return String((value as { code: unknown }).code);
  return JSON.stringify(value, null, 2);
};

export const FunctionCell = ({ value }: ReadyCell<"function">) => <Code code={codeOf(value)} />;

/** A method: its formula written out, what it is, its sources, and its code. */
export const MethodCell = ({ def, value }: ReadyCell<"function">) => {
  const tex = def.meta.tex;
  return (
    <span className="flex flex-col gap-1">
      {tex !== undefined && (Array.isArray(tex) ? tex : [tex]).map((t) => <Tex key={t} tex={t} block />)}
      <SourceLinks sources={def.meta.sources} />
      <Code code={codeOf(value)} />
    </span>
  );
};

/** A compiled formula: its lines written out. */
export const CompiledCell = ({ value }: ReadyCell<"function">) => {
  const v = value as { tex?: string; run?: unknown };
  return <span className="flex flex-col gap-1">{v.tex ? <Tex tex={v.tex} block /> : <Code code={codeOf(value)} />}</span>;
};

/** The library's functions together: each by name, as it is on hover; struck where the formulas
 * leave it out, why under them. */
export const FunctionsCell = ({ value }: ReadyCell<"function">) => {
  const all = value as Functions;
  if (!all.each?.length) return <span className="text-muted">none</span>;
  const left = all.each.filter((f) => f.error !== null);
  return (
    <span className="inline-flex flex-col gap-1">
      <span className="inline-flex flex-wrap gap-x-2 gap-y-1">
        {all.each.map((f, i) => (
          <code key={i} className={f.error === null ? "" : "text-far line-through"} aria-description={rawText(f)}>
            {f.name ?? "?"}
          </code>
        ))}
      </span>
      {left.map((f, i) => (
        <small key={i} className="text-far">
          {f.name ?? "?"}: {f.error}
        </small>
      ))}
    </span>
  );
};

/** A record's value as text: a seed's numbers (none: left unset, grey). */
const recordText = (v: unknown): string => (v === null ? "grey" : seedValueOf(v) !== null ? numbersText(seedValueOf(v)!) : String(v));

export const RecordCell = ({ value }: ReadyCell<"record">) => {
  const entries = Object.entries((value ?? {}) as Record<string, unknown>);
  if (entries.length === 0) return <span className="text-muted">none</span>;
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs">
      {entries.map(([k, v]) => (
        <span key={k}>
          <b>{k}</b> {typeof v === "number" ? fmt(v) : isCurve(v) ? <CurvePlot curve={v} size={24} /> : recordText(v)}
        </span>
      ))}
    </span>
  );
};

// ─────────────────────────────────────────────────────────────── diagrams

/** In the stages table: half size, without the words. */
const DiagramCell = ({ value }: ReadyCell<"diagram">) => <DiagramView value={value} scale={0.5} compact />;

// ─────────────────────────────────────────────────────────────── by kind

export const TEMPLATES: Templates = {
  setting: { renderers: { default: SettingCell }, editors: { default: SettingEditor } },
  stage: { renderers: { default: StageCell } },
  encoding: { renderers: { default: EncodingCell } },
  hop: { renderers: { default: HopCell } },
  deltas: { renderers: { default: DeltasCell } },
  declaration: { renderers: { default: DeclarationCell } },
  diagram: { renderers: { default: DiagramCell } },
  function: { renderers: { default: FunctionCell, method: MethodCell, compiled: CompiledCell, functions: FunctionsCell } },
  record: { renderers: { default: RecordCell } },
};
