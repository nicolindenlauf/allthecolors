/** A value as calculated: its template draws it once it is, the value as it is on hover; until it first
 * is, an ellipsis; none, a dash (or what the place it is in says); failed, its message, and under it why (and a retry where the engine
 * failed on it). Calculated again, it stays as it was under a spinner until the next is there
 * (useSettled, Calculating). */
import type { CellHandle, CellState, FailureReason, SlotTemplates } from "@nico.lindenlauf/corollary";
import type { ReactNode } from "react";
import { flexRender, useHandle } from "@nico.lindenlauf/corollary/react";
import { capital } from "../science/encodings/index.ts";
import { rawText } from "./raw.ts";

const FAILED: Record<FailureReason, string> = {
  timeout: "It took too long",
  unavailable: "What it reads couldn't be loaded",
  error: "Its code failed",
  engine: "The engine failed on it",
};

/** A cell's state as drawn, and whether it is being calculated again: meanwhile as it was before (its
 * value, none or its failure: the pending state's `before`), so what it shows changes once, when the
 * next is there, as a setting seen before does at once. Pending only until its first. */
export const useSettled = (cell: CellHandle): { state: CellState; calculating: boolean } => {
  const state = useHandle(cell);
  return state.status === "pending" && state.before !== null ? { state: state.before, calculating: true } : { state, calculating: false };
};

/** Over what is drawn as it was while its next is made (in the nearest `relative`): a veil and a
 * spinner, there only once it takes long enough to be seen, so a quick one doesn't flash. */
export const Calculating = () => (
  <span
    role="status"
    aria-label="Calculating again"
    className="pointer-events-none absolute inset-0 z-2 grid place-items-center rounded-[inherit] bg-panel/40 opacity-100 transition-opacity delay-300 duration-150 starting:opacity-0"
  >
    <span className="size-4 animate-spin rounded-full border-2 border-muted border-t-transparent" />
  </span>
);

export const Value = ({ cell, templates, none = NONE }: { cell: CellHandle; templates: SlotTemplates; none?: ReactNode }) => {
  const { state, calculating } = useSettled(cell);
  return (
    <span className="relative inline-block max-w-full">
      <Drawn cell={cell} state={state} templates={templates} none={none} />
      {calculating && <Calculating />}
    </span>
  );
};

/** What a cell without a value shows, unless told otherwise (`none`). */
const NONE = <span className="text-muted">—</span>;

const Drawn = ({ cell, state, templates, none }: { cell: CellHandle; state: CellState; templates: SlotTemplates; none: ReactNode }) => {
  if (state.status === "pending") return <span className="text-muted">…</span>;
  if (state.status === "none") return none;
  if (state.status === "failed") {
    const why = [state.message !== null && FAILED[state.reason], state.inherited && `in ${state.origin}, which it reads`].filter(Boolean).join(", ");
    return (
      <span className="flex flex-col">
        <span className="whitespace-pre-wrap text-far">
          ⚠ {state.message ?? FAILED[state.reason]}
          {state.retryable && (
            <button type="button" className="ml-1.5" aria-description="Calculate it again" onClick={cell.retry}>
              retry
            </button>
          )}
        </span>
        {why && <small className="text-muted">{capital(why)}</small>}
      </span>
    );
  }
  return <span aria-description={rawText(state.value)}>{flexRender(templates.cell, state)}</span>;
};
