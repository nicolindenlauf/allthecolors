/**
 * What the page shows where drawing it failed: an error its rendering threw (corollary's sheet throws
 * one it couldn't open, for the app's error boundary: this). Why, and the way back: undoing the
 * change that broke it, or drawing it again.
 */
import { tare } from "@nico.lindenlauf/tare";
import { Component, type ReactNode } from "react";

/** Of everything kept: the library, your display, the layout (as the bar's undo). */
const EVERYTHING = "";

export class Failed extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }
  render() {
    const { error } = this.state;
    if (error === null) return this.props.children;
    const again = () => this.setState({ error: null });
    return (
      <main className="flex flex-col items-start gap-3 px-5 py-10">
        <p className="font-semibold">The page couldn't be drawn.</p>
        <p className="whitespace-pre-wrap text-far">{error.message}</p>
        <span className="flex gap-1">
          <button
            type="button"
            aria-description="Undo the last change, then draw the page again"
            disabled={!tare.canUndo(EVERYTHING)}
            onClick={() => {
              tare.undo(EVERYTHING);
              again();
            }}
          >
            Undo
          </button>
          <button type="button" aria-description="Draw the page again as it is" onClick={again}>
            Draw it again
          </button>
        </span>
      </main>
    );
  }
}
