# All the colours

Takes colours from any encoding to any other, by data. Today it makes palettes from formulas and shows what becomes of them on their way to a screen, drawn as your own display shows them, in HDR where the browser can.

Every standard (sRGB, BT.2100, ACES, CSS, the cameras' logs, …) is data with its source. The app checks each choice against the standards and says why one doesn't work.

Open work and known errors: [ROADMAP.md](ROADMAP.md). What it leaves out, and why: [UNSUPPORTED.md](UNSUPPORTED.md).

## Run it

```sh
cp .env.example .env   # the ports
pnpm install
pnpm dev               # http://localhost:5300 (DEV_PORT)
pnpm test
```

`docker compose up --build` serves the built app on `APP_PORT`. On a server, `compose.yaml` and a `.env` are enough: with `BUILD_CONTEXT=https://github.com/nicolindenlauf/allthecolors.git#main` it builds from the repository.

## The words

| Word           | Means                                                                                                                                                                                                       |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Encoding**   | What a colour's numbers mean: colour model, primaries, white, transfer function, bit depth, scene or picture, the viewing conditions and the medium they are made for (ISO 22028-1's colour image encoding) |
| **Conversion** | From one encoding to another in four steps, an operator for each: chromatic adaptation, viewing condition compensation, tone mapping, gamut mapping                                                         |
| **Pipeline**   | A working encoding, the conversion into it and the conversion out of it                                                                                                                                     |
| **Generator**  | A formula making colours from seeds, in the working encoding                                                                                                                                                |
| **View**       | A generator, a pipeline, an output encoding, and the generator's seeds and parameters                                                                                                                       |

**Words** in the bar renames everything to what ACES, OpenColorIO or DaVinci Resolve call it.

## 1. Describe your display

Do this first: every colour on the page is drawn through it.

- **Encoding:** the one your system sends the display. In HDR, BT.2100 PQ; else sRGB.
- **Your display as it is:** what you know of it. SDR white (the brightness your system gives SDR), peak, black, primaries and white (measured, or from its EDID), the room's light. What you leave out is taken from the encoding.
- The bar says whether the screen is in HDR and whether this browser can draw it. If not, colours stop at SDR white.

Your system still changes what the app sends, and the display after it. So describe the display as your system presents it. On KDE, keep the SDR colour intensity at 0 %: above that, KWin widens colours by itself. The app doesn't correct the panel's own errors; a display profile in your system does.

## 2. Read a view

The cards show each view's output. The table under them follows every colour: seeds, into working, palette, into output, the difference between asked and shown (ΔE ITP, 1 is just noticeable), into your display. ▸ beside a view's name opens the steps of its conversions.

ⓘ says what something is and where it comes from. **Science** lists everything with its sources; what is still to be checked is in yellow.

## 3. Change it

- Everything in the library can be edited. A dot marks what differs from how it came; right-click resets a value, a group or an item.
- ⧉ copies a view, + adds one, ◂ ▸ move it to another slot.
- In a list, ⚠ marks what would stop the calculation, 🔒 what another choice fixes, slanted text what is unusual but works. You can choose any of them: it stays, says why, and what depends on it waits until you resolve it.
- To work at another white or bit depth, duplicate the encoding, change the copy and choose it.

## Write a generator

A declaration (JSON), then math.js lines. The last line gives colour `n`, as the working encoding's channels or as a colour:

```
{"seeds": {"base": "Where the turns start."}, "params": {"turn": {"value": 137.5, "min": 0, "max": 360}}}
rotateHue(base, n * turn)
```

- **Seeds** are colours, by name, each with what it is for. None declared: one, `seed`. One left unset in a view is neutral grey.
- **Params** are numbers (`value`, `min`, `max`, `step`, `note`) or curves (`[[0, 0], [1, 1]]`, called as functions). `N`, how many colours, is always there.
- **The lines read** `n` (0 to N − 1), `N`, `prev` (the colours so far), every seed and parameter by name, and the first seed's channels (`l`, `c`, `h` in OKLCh; `r`, `g`, `b` in RGB).
- **They call** math.js, the library's functions (`rotateHue`, `bitrev`, `argmax`; add your own under Functions) and the app's: `channels`, `hue`, `withHue`, `dE`, `grid`, `farthest`.

Nothing is converted for a generator. If it needs a certain working encoding, say so in its **rules**; a view breaking one stops there with your reason:

```json
[{ "field": "colourModel", "in": ["oklch"], "reason": "It reads l, c and h: {colourModel=} isn't OKLCh", "cite": [{ "source": "oklab" }] }]
```

- `in` lists the options allowed, `notIn` those that aren't; or give a `formula` over the fields.
- In a reason, `{field}` is the field's name and `{field=}` its value.
- The fields: `colourModel`, `primaries`, `colourSpaceWhitePoint`, `colourSpaceAdaptation`, `colourSpaceWhiteLuminance`, `transferFunction`, `digitalEncodingMethod`, `imageState`, `adoptedWhiteLuminance`, `imageBackground`, `surround`, `ambientIlluminance`, `adaptedWhiteChromaticity`, `adaptedWhiteLuminance`, `mediumWhiteLuminance`, `mediumWhiteChromaticity`, `mediumBlackLuminance`, `colourGamut`.

## Library files

**Export and import** shows what differs from the library as it comes, as a file to copy, keep or share.

```json
{
  "yourDisplay": { "display": "bt2100-pq", "overrides": { "adoptedWhiteLuminance": 150, "mediumWhiteLuminance": 1000 } },
  "views": { "2": { "generator": "golden-angle", "pipeline": "css4", "output": "srgb" } }
}
```

- An item the library has needs only what changes. A new item is given whole.
- `null` for a value leaves it unset, for an item takes it out. `{"value": 5, "ignored": true}` leaves it unset but keeps the number.
- A view's id is its slot.
- Measured chromaticities are `[x, y]`, primaries `{"red": [x, y], "green": [x, y], "blue": [x, y]}`.
- A source is `{"source": "bt2100"}` for one the app knows, else `{"title": "…", "url": "…"}`; each may add `at`, `verify` (still to check) and `"secondHand": true`.

**Add** lays the file over your library. **Replace** makes the library the file's. A file without `yourDisplay` leaves your display alone. Undo takes either back.

## Licence

[MIT](LICENSE). ACES 2.0's output transform ([its code](src/science/aces2.ts) and [its numbers](src/blocks/tone-mapping/aces2.ts)) is a port of the Academy's reference code and stays under that code's licence, [Apache 2.0](LICENSES/Apache-2.0.txt).
