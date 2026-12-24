/** Export and import: what differs from the library and your display as they come, as a file in the
 * form the library's defaults are written in (library/defaults.json, see file.ts): to read, copy or
 * save, or to take one in, pasted or opened: into the library as it is (adding), or as it comes
 * (replacing); your display, where the file has it, as it comes with the file's over it. A file of
 * your display alone sets it up again (after a reset, in another browser). */
import { useRead } from "@nico.lindenlauf/tare/react";
import { useMemo, useState, type ReactNode } from "react";
import { fileText } from "../library/file-text.ts";
import { LIBRARY_SCOPE } from "../library/paths.ts";
import { DISPLAY_SCOPE } from "../sheet/display-settings.ts";
import { exportFile, importFile } from "../sheet/settings.ts";
import { CardHead } from "./library.tsx";
import { CARD_NOTE, CARD_TITLE, CLOSED_CARD, OPEN_CARD, OPEN_HEAD } from "./look.ts";

/** Its card, as your display's (App.tsx Top, which opens and closes both, and gives its buttons and
 * what its closed header does): open, its header, its note and the file, as high as your display's card
 * beside it (the file fills what is left, and scrolls); closed, its header alone. */
export const ExportImport = ({ open, onClick, buttons, does }: { open: boolean; onClick: () => void; buttons: ReactNode; does: string }) => {
  const name = <h3 className={CARD_TITLE}>Export and import</h3>;
  return open ? (
    <section className={`${OPEN_CARD} flex flex-col`} aria-label="Export and import">
      <CardHead className={OPEN_HEAD} name={name} buttons={buttons} />
      <p className={CARD_NOTE}>
        What differs from the library and your display as they come, as a file. Copy it, or open or paste one, to add it or replace by: your display only by a
        file that has it.
      </p>
      <File />
    </section>
  ) : (
    <CardHead className={CLOSED_CARD} aria-description={does} onClick={onClick} name={name} buttons={buttons} />
  );
};

/** The file, of the whole library and your display: open only, as every change of them writes it anew. */
const File = () => {
  const library = useRead(LIBRARY_SCOPE);
  const display = useRead(DISPLAY_SCOPE);
  const exported = useMemo(() => fileText(exportFile()), [library, display]);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const text = draft ?? exported;
  // The browser hands a page the clipboard only where it is safe (https, or this computer's own).
  const copy = () => {
    if (navigator.clipboard === undefined)
      return setError("Not copied: the browser lets a page copy only over https (or from this computer). Select the file and copy it.");
    navigator.clipboard.writeText(text).catch((e: unknown) => setError(`Not copied: ${(e as Error).message}`));
  };
  const take = (how: "add" | "replace") => {
    try {
      importFile(JSON.parse(text), how);
      setDraft(null);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <>
      <textarea
        // Of no height of its own: the card's is the row's, which your display's card sets.
        className="min-h-16 grow basis-0 resize-none px-2 py-1.5 font-mono text-[12.5px]"
        spellCheck={false}
        value={text}
        onChange={(e) => setDraft(e.target.value)}
      />
      <div className="mt-1.5 flex items-center gap-1.5">
        <button type="button" onClick={copy}>
          Copy
        </button>
        <label
          className="cursor-pointer rounded-md border border-line bg-panel-2 px-2 py-0.5 hover:border-arrow"
          aria-description="Opens a .json export here, to add or replace by"
        >
          Open file…
          <input
            type="file"
            className="hidden"
            accept=".json,application/json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file === undefined) return;
              try {
                setDraft(await file.text());
                setError(null);
              } catch (read) {
                setError(`${file.name} can't be read: ${(read as Error).message}`);
              }
            }}
          />
        </label>
        <button
          type="button"
          disabled={draft === null}
          aria-description="Takes this file into the library as it is, as one change: each item it gives becomes the file's (one the library comes with: as it comes, with the file's settings over it), each it gives null is taken out, and your display, where it gives it, becomes as it comes with the file's settings over it. Everything else stays (undo takes it back)"
          onClick={() => take("add")}
        >
          Add
        </button>
        <button
          type="button"
          disabled={draft === null}
          aria-description="Makes the library this file's, as one change: what it doesn't say is as the library comes, items you added and it doesn't have taken out (undo brings them back); your display, where it gives it, as it comes with the file's settings over it, and otherwise as it is"
          onClick={() => take("replace")}
        >
          Replace
        </button>
        <button type="button" disabled={draft === null} onClick={() => (setDraft(null), setError(null))}>
          Discard
        </button>
      </div>
      {error && <p className="mt-1.5 whitespace-pre-wrap text-far">{error}</p>}
    </>
  );
};
