import { defineTransferFunction } from "../define.ts";

export default defineTransferFunction({
  id: "dcdm",
  order: 45,
  name: { standard: "DCDM (X′Y′Z′)" },
  definition: "Digital cinema's encoding of CIE XYZ: each of X, Y and Z over 52.37 cd/m², to the power 1/2.6, absolute.",
  absolute: true,
  gives: "signal",
  curve: { from: 0, pieces: [{ is: "(x / 52.37)^(1 / 2.6)" }] },
  light: "cd/m²",
  requires: [
    {
      field: "colourModel",
      in: ["xyz"],
      reason: "{transferFunction:dcdm} encodes CIE XYZ, not RGB",
      cite: [{ source: "dciDcss", at: "v1.0, 3.2.1.4–3.2.1.7: the DCDM's colour encoding" }],
    },
    {
      field: "imageState",
      in: ["output-referred"],
      reason: "{transferFunction:dcdm} encodes the light a reference projector shows: output-referred",
      cite: [{ source: "dciDcss", at: "v1.0, 3.2.1.4–3.2.1.7: the DCDM's colour encoding" }],
    },
  ],
  locks: [
    {
      field: "colourSpaceWhiteLuminance",
      value: 52.37,
      reason: "{transferFunction:dcdm}'s signal 1 is 52.37 cd/m²",
      cite: [{ source: "dciDcss", at: "v1.0, 3.2.1.4–3.2.1.7: the DCDM's colour encoding" }],
    },
  ],
  cite: [{ source: "dciDcss", at: "v1.0, 3.2.1.4–3.2.1.7: the DCDM's colour encoding" }],
});
