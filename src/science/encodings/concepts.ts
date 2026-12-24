/**
 * The glossary's concepts that aren't fields, options or a conversion's steps (conversions.ts): what
 * the encodings are, the image-state transitions between them, and what a conversion does besides its
 * steps. One term per concept, from ISO 22028-1
 * where it has one, else from one other source; each terminology's own word where it has one.
 */
import type { Concept } from "./types.ts";

export const CONCEPTS: Concept[] = [
  // ── what an encoding is
  {
    id: "colourImageEncoding",
    name: { standard: "colour image encoding", aces: "color encoding", ocio: "color space", resolve: "Color Space and Gamma" },
    definition:
      "The digital encoding of a digital image's colour values: a colour space encoding, with what is needed to read the values (the image state, the intended viewing environment, the reference medium).",
    cite: [{ source: "iso22028_1", at: "3.9" }],
  },
  {
    id: "colourEncoding",
    name: { standard: "colour encoding" },
    definition: "The generic term for a quantized digital encoding of a colour space: colour space encodings and colour image encodings alike.",
    cite: [{ source: "iso22028_1", at: "3.7" }],
  },
  {
    id: "colourSpaceEncoding",
    name: { standard: "colour space encoding" },
    definition: "The digital encoding of a colour space: its digital encoding method and its colour space value range.",
    cite: [{ source: "iso22028_1", at: "3.14" }],
  },
  {
    id: "colourSpace",
    name: { standard: "colour space" },
    definition: "A geometric representation of colours in space, usually of three dimensions.",
    cite: [{ source: "iso22028_1", at: "3.13" }, { source: "cieIlv" }],
  },
  {
    id: "additiveRgbColourSpace",
    name: { standard: "additive RGB colour space" },
    definition:
      "A colorimetric colour space of three primaries, defined by their chromaticities, a colour space white point and a colour component transfer function.",
    cite: [{ source: "iso22028_1", at: "3.3" }],
  },
  {
    id: "absoluteColorimetricCoordinates",
    name: { standard: "absolute colorimetric coordinates" },
    definition:
      "Tristimulus values (or coordinates derived from them) whose numbers are the magnitude of the physical stimulus: Y in cd/m², not a luminance factor.",
    cite: [{ source: "iso22028_1", at: "3.1" }],
  },
  {
    id: "pictureReferred",
    name: { standard: "picture-referred" },
    definition: "Output-referred and original-referred together: the image states of a hardcopy or softcopy picture.",
    cite: [{ source: "iso22028_1", at: "3.34" }],
  },
  {
    id: "standardEncoding",
    name: { standard: "standard colour image encoding" },
    definition: "A colour image encoding defined and documented by a standards body or industry consortium: sRGB, BT.2100 PQ, ACEScg, … The app's presets.",
    cite: [{ source: "iso22028_1", at: "3.39, 3.40" }],
  },
  // ── the stages
  {
    id: "workingEncoding",
    name: { standard: "working encoding", aces: "working space", resolve: "Timeline Color Space" },
    definition:
      "The colour image encoding a pipeline holds its colours in between the input and the output, one of the library's: the generator's formula works in it, on its numbers. ISO 22028-1 has no term for it.",
    cite: [{ source: "acescg" }, { source: "resolve" }],
  },
  {
    id: "outputEncoding",
    name: { standard: "output encoding", ocio: "display", resolve: "Output Color Space" },
    definition: "The output-referred colour image encoding a pipeline renders for: a real or virtual output device and viewing conditions.",
    cite: [{ source: "iso22028_1", at: "3.33" }],
  },
  {
    id: "display",
    name: { standard: "display" },
    definition: "The real softcopy device you look at, described by the colour image encoding it takes and the light it gives.",
    cite: [{ source: "iso22028_1", at: "3.37" }],
  },
  // ── between image states
  {
    id: "colourRendering",
    name: { standard: "colour rendering", aces: "Output Transform", ocio: "view transform", resolve: "Output DRT" },
    definition:
      "Mapping scene-referred data to output-referred data: compensating for the viewing conditions, tone and gamut mapping onto the reproduction's dynamic range and gamut, and preference adjustments.",
    cite: [{ source: "iso22028_1", at: "3.11" }],
  },
  {
    id: "colourReRendering",
    name: { standard: "colour re-rendering" },
    definition:
      "Mapping picture-referred data for one medium and viewing conditions to data for another: BT.2390's display mapping between HDR displays is one.",
    cite: [{ source: "iso22028_1", at: "3.12" }, { source: "bt2390" }],
  },
  {
    id: "inverseColourRendering",
    name: { standard: "inverse colour rendering", aces: "inverse Output Transform", ocio: "inverse view transform", resolve: "Input DRT" },
    definition:
      "Estimating scene-referred data from output-referred data by running a colour rendering backwards. ISO 22028-1 names only its film counterpart, the film unrendering transform.",
    cite: [{ source: "iso22028_1", at: "3.21" }],
  },
  // ── a conversion, besides its steps (conversions.ts)
  {
    id: "colourSpaceConversion",
    name: { standard: "colour space conversion", ocio: "ColorSpaceTransform", resolve: "Color Space Transform" },
    definition:
      "Decoding values to absolute colorimetric coordinates, or encoding them from those: transfer functions, primaries matrices and colour models. Exact.",
    cite: [{ source: "iso22028_1", at: "3.1, 3.3" }],
  },
  {
    id: "renderingIntent",
    name: { standard: "rendering intent" },
    definition:
      "How a conversion treats colours and whites: perceptual, saturation, relative colorimetric (white maps to white) or absolute colorimetric (the medium's white kept too, on colours already adapted to the profile connection space's white, as for proofing).",
    cite: [{ source: "icc", at: "6.2" }],
  },
];
