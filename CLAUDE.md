# All the colours

A generalized colour processor: it converts anything into anything, **by data**. Every standard is data, all data runs through the same functions, so where a standard's data is right, its results are right. Palettes made by formulas are its first use; images, video and print are to come.

Correctness is the point of the app. [README.md](README.md) says what it does, [ROADMAP.md](ROADMAP.md) what is open and what is known to be wrong, [UNSUPPORTED.md](UNSUPPORTED.md) what it doesn't do and why.

## Principles

| Principle                         | Means                                                                                                                                                                                                                                                                                                    |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Data, not branches**            | The engine knows no standard by name. One that doesn't fit is never special-cased: widen the shape for its whole class, or drop it and list it in UNSUPPORTED.md, with why. So is whatever takes more special-casing than it is worth: list it, don't ask.                                               |
| **Two sources of data**           | What the app brings, hidden: building blocks (colour models, primaries, whites, curves, operators, …). What users extend: the library, whose defaults are a file like any they could import.                                                                                                             |
| **As published**                  | A named method follows its source: set up and applied as there, it gives the source's results. Its defaults may be ours. Where the source is silent, extend it in its own spirit and say so. A variant is another item under another name. Judge the model against the science, never against this code. |
| **By definition**                 | No tolerances, no shortcuts. A wrong result at an edge means the model lacks a constraint.                                                                                                                                                                                                               |
| **Once**                          | One engine, one settings renderer, one definition of each concept.                                                                                                                                                                                                                                       |
| **Like real pipelines**           | Between two sound designs, take what OpenColorIO, Resolve and ACES do.                                                                                                                                                                                                                                   |
| **Flagged, never fixed silently** | An invalid choice can be made. It stays, says why, and stops what depends on it until it is resolved.                                                                                                                                                                                                    |
| **Cited**                         | Every block, field, operator, method and library item names its source, in the data. `verify` says what is still to check, `secondHand` that only something quoting the source was read.                                                                                                                 |

## Decided

Changing one of these is a question for me first.

**Encodings and conversions**

- An encoding (ISO 22028-1) holds everything there is to know about its colours, bit depth included. So converting one into itself changes nothing, by definition.
- Every conversion runs through one engine (`hop.ts`): decode, chromatic adaptation, viewing conditions, tone mapping, gamut mapping, encode, an operator per step. It runs in floating point and rounds once, into the target's bit depth ("continuous" doesn't round).
- Colours of an image share one encoding, stored once. Coordinates are the only thing kept per colour.
- Building blocks hold data only. A transfer function is its published formula, one direction, the other derived. A colour model and an operator are chains of elements from a closed list.
- What can't be data is a named function in code that takes all its numbers as data. Avoid it where possible.
- A colour has as many coordinates as its model.
- A step says how far it moved a colour (ΔE ITP, relative to the white), marked from 1 up, a just noticeable difference. Operators flag nothing. What an encoding can't hold is said.
- Lookup tables will come (measured displays, print profiles). The app and the system's display profile must never both correct the same panel.

**Pictures and video** (to come: ROADMAP.md, 1)

- Exact (CPU) or fast (GPU) is a view's setting, fast unless set, with how far the two are apart said beside it. Palettes are always exact. Set to exact, video plays fast, and the frame it is stopped at is exact.
- A picture is always written exact; video fast, or exact if asked.
- An encoding is made from what the file says, shown, and what I choose instead wins. A file that says nothing is asked about each time, the likeliest chosen beforehand and marked as a guess.
- Chroma subsampling is undone while reading a file, before the engine.

**Pipelines and generators**

- A pipeline is a working encoding and two conversions, each chosen from the library. Luminances belong to the encoding: for another white, duplicate the encoding.
- A generator works on the working encoding's numbers. What it needs of that encoding are rules, merged onto the encoding's own. Nothing is converted for it.
- Seeds are input data, parameters are how a generator works, the encoding is their frame: three separate things. A seed left unset is neutral grey, so a new view may be all grey.
- A method may be capped to what can be computed. It gives its paper's results when set up as in the paper; results are never bundled, seeds never fixed in the formula.
- Formulas and library functions are never JavaScript: an imported file must not be able to run code.

**Library**

- Building blocks cover ITU-T H.273, the ICC's registry, CSS Color 4 and HDR, and the Color Interop Forum's IDs. A library item is only what is in use today. ACES 1.x's outputs stay out.
- It ships standards only. An item has a name only if it models a standard or does something worth naming. Users share everything else as files, and a shipped generator needn't have a shipped pipeline it runs on.
- What a browser has kept may be dropped by a change. Nothing is migrated.
- A file holds only what differs from the defaults. A value that can be left unset is one key, `{ value, ignored }`. Views sit in numbered slots.

**Page**

- ⓘ says what a value or input does. Hovering shows a button's action or a value as it is, in one box for the whole page: its `aria-description`, never a `title` (`src/ui/tip.tsx`). Everything else (why it is locked, invalid, not drawn) is a permanent note under the item.
- Dependency arrows show on hover only. A table group names the encoding its stages are in. Diagrams show every encoding in play.
- A diagram names nothing it draws until it is hovered: it then stands out and says its name and what it is, in the same words in every diagram (`src/ui/legend.tsx`).
- Settings are tare keys, one per property, the shipped library their defaults. Right-click resets a value, a group, an item. A component subscribes to the narrowest scope it shows.

## Where things are

| Folder                              | Holds                                                                                                                                    |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `src/blocks/<kind>/`                | building blocks, a file each, found by the registry: adding one is adding its file                                                       |
| `src/science/chain/`                | what runs the data: formulas, curves, chains of elements, the spaces they work in, and the few algorithms that are code (`functions.ts`) |
| `src/science/encodings/`            | the model as data: fields, rules, validation; decoding and encoding (`convert.ts`); running a conversion (`hop.ts`)                      |
| `src/science/pipeline.ts`           | the stages, and what halts each                                                                                                          |
| `src/science/sources.ts`            | every source cited                                                                                                                       |
| `src/science/reference-values.json` | what each standard prints, one table: what goes in, what comes out, the source                                                           |
| `src/formulas/`                     | the formula language; the functions the app brings (`native/`)                                                                           |
| `src/diagrams/`                     | the diagrams, a folder each: what one works out, and its drawing                                                                         |
| `src/library/`                      | families of items, their settings and files; `defaults.json`                                                                             |
| `src/sheet/`                        | the corollary sheet: a widget per item, the Views table                                                                                  |
| `src/ui/`                           | the page                                                                                                                                 |

## Checking

- `pnpm typecheck`; `pnpm test`.
- A new transfer function, colour model or operator needs a row in `reference-values.json`: the test fails without one. A stand-in for a source that prints none says so (`standIn`).
- Few tests, end to end where possible. They compare with published values (one table, one test), or guard settings and wiring. Where a source prints no value, OCIO, colour-science or Color.js stands in, marked as that.
- An old test binds nobody: drop or merge it when it no longer earns its keep.
- None for what the types guarantee, none twice, no export only for a test. Prove a new one by breaking what it guards.
- Setups only a test needs go in `src/science/test-library.json`, never in the defaults.
- vitest doesn't run the sheet through the engine's workers. After changing what the sheet reads, look at the page (my dev server is on :5300, and Vite allows one per project: build with `--outDir` into the scratchpad and serve that on your own port). The volume diagram needs `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.
- Every file is as Prettier's latest writes it at `--print-width 160`, but those `.prettierignore` names. `defaults.json` has to equal what the export writes, byte for byte.

## Traps

- Show a colour only through `src/ui/hdr.tsx`. Chromium draws CSS colours in 8-bit SDR; only its float16 PQ canvas reaches HDR.
- A sheet formula gives none as soon as a value it reads is null, unless it reads it with `maybe`.
- tare drops a kept value whose JSON type differs from its default's.
- Never `tare.reset(DISPLAY_SCOPE)`: that scope also holds the page's own state.
- Whatever stops a stage belongs in its `…Halts` function, never a bare throw, so menus can mark the choice beforehand.
- Only an arrow's target may render on hover (`widget.tsx`); anything larger makes hovering slow.
