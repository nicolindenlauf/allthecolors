import { definePrimaries } from "../define.ts";

export default definePrimaries({
  id: "adobe-rgb",
  order: 70,
  name: { standard: "Adobe RGB (1998) primaries", resolve: "Adobe1998" },
  short: "Adobe RGB (1998)",
  definition: "Adobe RGB (1998)'s primaries: BT.709's red and blue, a greener green.",
  red: [0.64, 0.33],
  green: [0.21, 0.71],
  blue: [0.15, 0.06],
  recommends: [
    {
      field: "colourSpaceWhitePoint",
      in: ["d65"],
      reason: "{primaries:adobe-rgb} are standardised with {colourSpaceWhitePoint:d65}",
      cite: [{ source: "adobeRgb" }],
    },
  ],
  cite: [{ source: "adobeRgb" }, { source: "iccAdobeRgb" }],
});
