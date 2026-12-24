import { defineColourModel } from "../define.ts";
import { onItsWhite } from "./rules.ts";

export default defineColourModel({
  id: "xyz",
  order: 55,
  name: { standard: "CIE XYZ" },
  definition:
    "CIE 1931 tristimulus values, through a transfer function: linear, relative to the colour space white (its Y 1, 0 the black), as CSS's xyz-d50 and xyz-d65; or absolute, through digital cinema's curve (the DCDM's X′Y′Z′) or PQ.",
  channels: [
    { id: "x", name: "X", range: [0, 1] },
    { id: "y", name: "Y", range: [0, 1] },
    { id: "z", name: "Z", range: [0, 1] },
  ],
  coded: true,
  of: "xyz",
  chain: ["transferFunction"],
  locks: [
    {
      field: "primaries",
      value: "none",
      reason: "{colourModel=} is a colour space of its own, not worked out from RGB primaries",
      cite: [{ source: "cie15", secondHand: true }],
    },
  ],
  requires: [
    {
      field: "transferFunction",
      notIn: ["none"],
      reason: "{colourModel=} has no non-linearity of its own: it needs a {transferFunction} (linear at least)",
      cite: [
        { source: "css4", at: "10.9" },
        { source: "h273", at: "8.3: the YZX representation, through any transfer characteristics" },
      ],
    },
  ],
  recommends: [onItsWhite([{ source: "css4", at: "10.9: the reference white of xyz-d50 is D50, of xyz-d65 D65" }])],
  cite: [
    { source: "cie15", secondHand: true },
    { source: "css4", at: "10.9, the predefined CIE XYZ color spaces" },
    { source: "dciDcss", at: "v1.0, 3.2.1.4–3.2.1.7: the DCDM's colour encoding" },
    { source: "h273", at: "table 4, value 0" },
  ],
});
