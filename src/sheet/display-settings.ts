/**
 * Your display, as settings outside the library: the encoding you look at, what you give of your
 * display in place of that encoding's own (measured, or as your system sets it up), and the conversion
 * of the library a view's output goes into it by. The same schema as the library's
 * (library/schema.ts), so the sheet, the page and what is kept are made from it alike.
 */
import { conversionSetting } from "../library/families/conversions.ts";
import { haltsAt, throughViews, type Halts } from "../library/halts.ts";
import type { Item } from "../library/family.ts";
import { givenIn, overridden, overrideSetting } from "../library/parts/encoding.ts";
import type { Node } from "../library/schema.ts";
import type { Encoding, FieldId } from "../science/encodings/index.ts";
import { displayHalts, onDisplayHalts } from "../science/pipeline.ts";

/** What of your display may be given in place of its encoding's own: what is measured of a display,
 * or set up on it, and the room it is in. */
const YOURS: readonly FieldId[] = [
  "adoptedWhiteLuminance",
  "imageBackground",
  "surround",
  "ambientIlluminance",
  "mediumWhiteLuminance",
  "mediumWhiteChromaticity",
  "mediumBlackLuminance",
  "colourGamut",
];
/** Where they are kept. */
const OVERRIDES = "overrides";

export const DISPLAY_SETTINGS: readonly Node[] = [
  {
    id: "display",
    name: { standard: "Your display" },
    note: "The encoding of the display you are looking at, the same for every view (an encoding of the library: its primaries, its peak as its medium's white, its SDR white as its adopted white's luminance). It changes no view's data but the Into your display column, which converts each view's output into it; every colour the page draws (the cards, the diagrams, the stages' swatches, seeds, the picker) goes through the display conversion below into it, from the encoding the colour is in.",
    type: { is: "item", family: "encodings" },
    default: "srgb",
  },
  {
    id: OVERRIDES,
    name: { standard: "Your display as it is" },
    note: "Where your display, or the room it is in, isn't as its encoding says: measured, or as your system sets it up (its SDR white, its peak). Each one given takes the encoding's place; left as the encoding's, the encoding's own is taken.",
    settings: YOURS.map((field) => overrideSetting(field, "display", OVERRIDES)),
  },
  conversionSetting("conversion", "display", "relative-clip"),
];
/** The display conversion as your display's settings show it: into the encoding they name, as they give it. */
export const DISPLAY_CONVERSION = { hop: "display", to: "display", toOverrides: OVERRIDES } as const;

/** Your display's encoding: the one your display's settings name, with what they give of your display
 * in its place. */
export const yourEncoding = (named: Encoding, item: Item): Encoding => overridden(named, givenIn(item, OVERRIDES));

/** What stops the page drawing: your display's encoding, and the display conversion from each view's
 * output into it. */
export const DISPLAY_HALTS: Halts = {
  reads: ["encodings", "conversions", "views", "generators", "pipelines"],
  of: (item, library) => {
    const named = typeof item.display === "string" ? library.encodings?.[item.display]?.encoding : undefined;
    if (named === undefined) return [];
    const display = yourEncoding(named, item);
    const own = haltsAt(displayHalts(display), { display: ["display"] });
    const choice = typeof item.conversion === "string" ? library.conversions?.[item.conversion]?.choice : undefined;
    if (choice === undefined) return own;
    const onIt = throughViews(
      library,
      () => true,
      (view) => {
        const output = library.encodings?.[view.output]?.encoding;
        return output === undefined ? [] : haltsAt(onDisplayHalts(output, display, choice), { display: ["display"], displayChoice: ["conversion"] });
      },
      own,
    );
    return [...own, ...onIt];
  },
};
/** Where they are kept. */
export const DISPLAY_SCOPE = "view";
export const displayKey = (path: string) => `${DISPLAY_SCOPE}/${path}`;
