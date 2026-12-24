import { defineOperator } from "../define.ts";

export default defineOperator({
  id: "css4",
  order: 10,
  name: { standard: "CSS Color 4 gamut mapping" },
  short: "CSS 4 mapping",
  definition:
    "OKLCh chroma lowered at constant lightness and hue until clipping changes the colour by less than a just noticeable difference (0.02 ΔE OK): CSS Color 4's Binary Search Gamut Mapping with Local MINDE, one of the algorithms it gives. A colour of OKLab lightness 1 or more it takes to white, of 0 or less to black, as the algorithm's first steps do (an imaginary colour, of no or negative luminance, comes out black). It gives them for SDR colours; here 1 is the medium's white, HDR's too.",
  performs: ["gamutMapping"],
  exact: false,
  steps: {
    gamutMapping: {
      in: { colourModel: "rgb", onMedium: true },
      do: [
        {
          run: "localMinde",
          space: { colourModel: "oklch", onMedium: true, colourSpaceWhitePoint: "d65", colourSpaceAdaptation: "bradford" },
          jnd: 0.02,
          epsilon: 0.0001,
        },
      ],
      label: "CSS Color 4 gamut mapping",
    },
  },
  cite: [
    { source: "css4", at: "14.2.1–14.2.2, Binary Search Gamut Mapping with Local MINDE" },
    { source: "css4", at: "10.10–10.11, converting to and from Oklab: a D50 space (prophoto-rgb) adapted to D65 by linear Bradford" },
    { source: "oklab" },
  ],
});
