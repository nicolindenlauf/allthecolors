/**
 * What each calculated value of the sheet says of itself: its title, a sentence, its formula written
 * out (KaTeX), what Resolve calls it, and where its method is published. A setting says so itself
 * (library/schema.ts), a building block too (blocks/). A value made by a method of the app's own cites
 * that method's sources (science/described.ts): one statement, one citation.
 */
import { FORMULA_LANGUAGE } from "../formulas/math.ts";
import { NEUTRAL_GREY } from "../science/colour.ts";
import { MONOTONE_CUBIC } from "../science/curve.ts";
import { DELTA_E_ITP } from "../science/delta-e.ts";
import type { Cite } from "../science/encodings/types.ts";
import { TO_THE_BROWSER } from "../science/pipeline.ts";
import type { SourceKey } from "../science/sources.ts";

const cite = (...sources: (SourceKey | Cite)[]): Cite[] => sources.map((source) => (typeof source === "string" ? { source } : source));

type Doc = { title: string; note: string; tex?: string | string[]; resolve?: string; cite?: readonly Cite[] };

export const DOCS = {
  // ── encodings and conversions
  encoding: {
    title: "Encoding",
    note: "The colour image encoding its fields make, as chosen: what a view outputs to, or your display is. Choosing an option moves the fields it locks; anything else stays as chosen. Where a combination breaks a rule, it says which and why, and nothing reading it calculates on until that is resolved.",
    cite: cite("iso22028_1"),
  },
  hopChoice: {
    title: "Operators",
    note: "A conversion's operator for each step (chromatic adaptation, viewing condition compensation, tone mapping, gamut mapping) and the numbers they take. Where it is chosen, between two encodings, a step doesn't apply where they make it so (no gamut to map into for a scene), nor where an operator performing several (ACES 2.0) takes it over; an operator breaking its rules there stops what reads it, until resolved.",
    cite: cite("iso22028_1"),
  },
  // ── generator
  formula: {
    title: "Formula",
    note: "math.js lines, as in the reference: first a JSON declaration (seeds, params), then expressions; the last gives colour n, on the working encoding's numbers. Every colour runs them in their order; a line giving the same for every colour runs once per palette.",
    cite: FORMULA_LANGUAGE.cite,
  },
  declaration: {
    title: "Declaration",
    note: 'The formula\'s opening {…}, parsed: the seeds by name, each with what it is for, shown at its ⓘ ({"from": "Where the blend starts", "to": null}; none: one, seed), and the parameters (each with its note where it has one: {"value": …, "note": "…"}), N (how many colours) among them always, 9 unless it declares its own. It works on the working encoding\'s numbers, as Resolve grades in its timeline space: what it requires of that encoding, what it is and its sources are the generator\'s own settings. Changing it rebuilds the sheet; the expressions after it don\'t.',
  },
  compiled: {
    title: "Compiled",
    note: "math.js's compile of the lines, calling the library's functions (Functions: rotateHue, bitrev, …), the built-in ones (channels, hue, withHue, grid, farthest, dE) and math.js's. A syntax error fails it with math.js's message, at its line and column, and every view reading it shows that.",
    cite: FORMULA_LANGUAGE.cite,
  },
  // ── function
  definition: {
    title: "Definition",
    note: 'A function the formulas call, in their language: its name and arguments, then its value, on one line ("rotateHue(c, degrees) = withHue(c, hue(c) + degrees)") or as lines after "f(x, y)", the last giving it. It sees its arguments, every function (so one calls another) and math.js, not a generator\'s variables.',
    cite: FORMULA_LANGUAGE.cite,
  },
  functionCompiled: {
    title: "Compiled",
    note: "The definition written out. Fails where it doesn't compile, or where another function of its name comes before it in the library (the formulas call that one).",
    cite: FORMULA_LANGUAGE.cite,
  },
  functions: {
    title: "Every function",
    note: "The library's functions together, as every formula calls them: by name, the first of a name in the library's order. One that doesn't compile fails only where it is called.",
  },
  seeds: { title: "Seeds", note: "Every seed's numbers by name, as the view gives them: none for one left unset (grey)." },
  params: { title: "Parameters", note: "Every parameter by name: those the formula declares, and N, how many colours." },
  // ── the bar
  screen: {
    title: "Screen",
    note: "Whether your screen is in HDR (the browser's (dynamic-range: high)), and whether this browser has HDR canvases (2D, rec2100-pq, float16, extended). With them, each swatch is one, its pixel the PQ signal, which the browser composites as HDR (as testufo.com/hdr's are). Without them, colours are CSS colours, color(rec2100-pq …) where the browser takes it, else xyz-d65: Chromium rasters the page in 8 bits, so they stop at SDR white even where it parses HDR ones.",
    cite: cite("csshdr"),
  },
  words: { title: "Words", note: "The words the page uses for the encodings' fields and the conversions' steps." },
  arrowsReach: { title: "Arrows reach", note: "How far the arrows reach from what you hover: how many steps of what it reads, and of what reads it." },
  // ── your display
  yourDisplayEncoding: {
    title: "Its encoding",
    note: "Your display's colour image encoding as it is: the library's, with what you give of your display in its place (Your display as it is). Its primaries and white, its peak (medium white), black and SDR white (adopted white luminance).",
    cite: cite("iso22028_1", "csshdr"),
  },
  // ── views
  seedStage: {
    title: "Seeds",
    note: "The seeds as entered: one image, their colour image encoding once (the view's seeds' encoding, else the working encoding) and each seed's numbers in it, in the order the formula declares them; one left unset neutral grey there, an 18% grey card under its adopted white. The light they mean is what that encoding decodes them to (absolute XYZ, cd/m²): its transfer function, primaries and white, its luminances.",
    cite: cite("iso22028_1", "colorjs", ...NEUTRAL_GREY.cite),
  },
  intoWorking: {
    title: "Into working",
    note: "The seeds through the pipeline's input conversion into the working encoding: decoded, adapted from its adopted white to the working one, compensated for the viewing conditions between pictures, its luminance taken relative to its white (or as it is, absolute, or expanded by an inverse tone mapping), mapped into a gamut where asked, encoded. A view's rows under it show each step.",
    tex: String.raw`\mathbf{w} = E_{\mathrm{work}}\Big(A_{W_s\to W_w}\,\mathbf{XYZ}_s\cdot\frac{L_{W_w}}{L_{W_s}}\Big)`,
    cite: cite("iso22028_1", "icc", "bt2408"),
  },
  palette: {
    title: "Palette",
    note: "The compiled formula at each step, on the working encoding's numbers: the seeds' channels, n, N, prev and the parameters θ give colour n there. Where the working encoding breaks a rule the generator requires of it, it stops here, saying which: change the working encoding. grid() samples what the view's display can be sent, farthest() measures colours as it shows them.",
    tex: String.raw`\mathbf{p}_n = f\big(\mathbf{x},\,n,\,N,\,\mathbf{p}_{0..n-1},\,\theta\big)`,
    cite: FORMULA_LANGUAGE.cite,
  },
  steps: {
    title: "Steps",
    note: "The rows under a view: a step of a conversion each (chromatic adaptation, viewing condition compensation, tone mapping, gamut mapping). In each column a conversion makes, what that step did there: its operator, each colour as it left it.",
  },
  chromaticAdaptation: {
    title: "Chromatic adaptation",
    note: "A von Kries scaling in a cone-like space (linear Bradford, CAT16 or CAT02), from the adopted white of the encoding converted from to that of the one converted to, both at Y = 1, so white keeps its luminance. The colours as an observer adapted to the new white would see them.",
    tex: String.raw`\mathbf{XYZ}_d = M^{-1}\,\mathrm{diag}\!\left(\frac{M\,\mathbf{XYZ}_{W_d}}{M\,\mathbf{XYZ}_{W_s}}\right) M\,\mathbf{XYZ}_s`,
    cite: cite("icc", { source: "cie248", secondHand: true }, { source: "li2017", at: "eqs. 20–21 at D = 1" }),
  },
  appearance: {
    title: "Viewing condition compensation",
    note: "CAM16 (Li et al. 2017) read under the viewing conditions of the encoding converted from, and back under those of the one converted to, lightness J, chroma C and hue h kept: on the light from its medium's black (0) to its adapted white (100), which stay. Each side's conditions: L_A the image background's luminance, Y_b it over the adapted white's, the surround by S_R, a white's luminance under the ambient illuminance (E/π) over the adapted white's (dark at 0, dim below 0.2, average from it); D = 1, chromatic adaptation being the step before. Colorimetric: as it is.",
    tex: [
      String.raw`J = 100\left(\frac{A}{A_w}\right)^{cz},\quad z = 1.48 + \sqrt{n},\quad n = \frac{Y_b}{Y_w},\quad L_A = \frac{L_W\,Y_b}{Y_W}`,
      String.raw`C = t^{0.9}\sqrt{\frac{J}{100}}\,\big(1.64 - 0.29^{n}\big)^{0.73},\qquad S_R = \frac{L_{SW}}{L_{DW}} = \frac{E/\pi}{L_W}`,
    ],
    cite: cite({ source: "li2017", at: "Appendix A, eqs. A1–A2" }, { source: "cie248", secondHand: true }),
  },
  toneMapping: {
    title: "Tone mapping",
    note: "Relative: the white of the encoding converted from to that of the one converted to, and with black point compensation (ISO 18619) its black to that one's black. Absolute: as it is. BT.2408's EETF: on ICtCp's I, from the white of the medium converted from (a scene has none: the scene's peak given) to the white and black of the one converted to; chroma scaled with I. BT.2446's methods A and C: between HDR and SDR displays. ACES 2.0: tonescale and chroma compression in its JMh, which also adapts and maps the gamut.",
    tex: [
      String.raw`E_1 = \frac{\mathrm{PQ}(L) - \mathrm{PQ}(L_B)}{\mathrm{PQ}(L_W) - \mathrm{PQ}(L_B)},\qquad K_S = 1.5\,m_{\max} - 0.5`,
      String.raw`E_2 = \begin{cases}E_1 & E_1 < K_S\\ P(E_1) & K_S \le E_1 \le 1\end{cases},\qquad E_3 = E_2 + m_{\min}\,(1 - E_2)^4`,
      String.raw`P(E) = (2T^3 - 3T^2 + 1)K_S + (T^3 - 2T^2 + T)(1 - K_S) + (-2T^3 + 3T^2)\,m_{\max},\quad T = \tfrac{E - K_S}{1 - K_S}`,
      String.raw`(C_T', C_P') = \min\!\left(\tfrac{I}{I'},\,\tfrac{I'}{I}\right)(C_T, C_P)`,
    ],
    cite: cite("bt2408", "bt2100", "aces2"),
  },
  gamutMapping: {
    title: "Gamut mapping",
    note: "Into the colour gamut of the encoding converted to (its reference medium's: the gamut field, else its primaries), up to its medium's white. CSS Color 4 (0.02 is its just-noticeable difference); BT.2407's soft clip; distance compression by ACES RGC's curve above threshold t, then clipped; clip; or kept as it is.",
    tex: [
      String.raw`\text{largest } C' \le C:\ \ \Delta E_{\mathrm{OK}}\big(\mathrm{clip}(L, C', h),\,(L, C', h)\big) < 0.02`,
      String.raw`d' = t + \frac{d - t}{\big(1 + (\frac{d - t}{s})^{p}\big)^{1/p}},\quad d = \frac{\max(\mathbf{c}) - c}{\max(\mathbf{c})}`,
    ],
    cite: cite("css4", "oklab", "rgc", "aces2"),
  },
  encoded: {
    title: "Into output",
    note: "The working palette through the pipeline's output conversion: the output encoding's values at its bit depth (its digital encoding method's: integer codes rounded and clipped, half or single floats; continuous ones as they are). What the view outputs: ΔE ITP, the diagrams and your display take it as it is. Where storing a colour moved it by ΔE ITP 1 or more (its steps too coarse, or the colour beyond what its values hold), its swatch says so.",
    tex: String.raw`E' = \left(\frac{c_1 + c_2\,Y^{m_1}}{1 + c_3\,Y^{m_1}}\right)^{m_2},\quad Y = \frac{L}{10\,000}`,
    cite: cite("iso22028_1", "st2084", "bt2100", { source: "srgb", secondHand: true }, "bt1886"),
  },
  onYourDisplay: {
    title: "Into your display",
    note: "The output through the display conversion into your display's encoding: the values your display is sent (its colour code), drawn as the browser takes the light they mean (the Rec. 2100 PQ signal in an HDR canvas; CSS, up to SDR white, without). Where the output is in your display's encoding there is nothing to convert: it is sent as it is. The only column your display changes.",
    tex: String.raw`L_{\mathrm{sent}} = \mathrm{clip}_{\mathrm{display}}(L)\cdot\frac{203}{L_{\mathrm{SDR}}}`,
    cite: TO_THE_BROWSER.cite,
  },
  deltaE: {
    title: "ΔE ITP",
    note: "Per swatch, asked for (the palette, in working) against the output, each relative to its own adopted white (the working colours scaled to the output's white luminance, both adapted to D65); 1 is about a just-noticeable difference. Also the closest pair in the output. A tone mapping that renders a scene (ACES 2.0 puts 0.18 at about 15 cd/m² on a 1000 cd/m² output) scores high by design: what it shows is its rendering, not a fault.",
    tex: String.raw`\Delta E_{\mathrm{ITP}} = 720\sqrt{\Delta I^2 + \Delta T^2 + \Delta P^2},\quad T = 0.5\,C_T,\ P = C_P`,
    cite: DELTA_E_ITP.cite,
  },
  curveParam: {
    title: "Curve",
    note: "A curve the formula declares, called as a function of x from 0 to 1. Drag a point; press elsewhere on the square to add one; double-click one (or Delete) to take it out; arrow keys move the one in focus. Joined as grading curves are: smooth, through every point, never past its neighbours.",
    tex: String.raw`y = h_{00}(t)\,y_k + h_{10}(t)\,\Delta x\,m_k + h_{01}(t)\,y_{k+1} + h_{11}(t)\,\Delta x\,m_{k+1}`,
    cite: MONOTONE_CUBIC.cite,
  },
  diagramSettings: { title: "Settings", note: "The diagram's settings together, as every view's drawing of it reads them." },
  // ── science: the Science widget's methods, which the stages call (cited by the blocks and methods that make them)
  sSeeds: { title: "Seeds", note: "The seeds' numbers in their encoding, those left unset grey there (CSS pasted in is parsed by Color.js)." },
  sIntoWorking: {
    title: "Into working",
    note: "The input conversion: decode, adapt, compensate the viewing conditions, tone map, map the gamut, encode, each as the pipeline chooses.",
    tex: String.raw`M = P\,\mathrm{diag}\big(P^{-1}\,\mathbf{XYZ}_W\big)`,
  },
  sPalette: { title: "Palette", note: "The generator's rules checked against the working encoding, then the formula's colours, there." },
  sIntoOutput: {
    title: "Output conversion",
    note: "The output conversion: decode, adapt, compensate the viewing conditions, tone map, map the gamut, encode (the transfer functions: sRGB, BT.1886, PQ, HLG with its OOTF, DaVinci Intermediate, ACEScct, …; the colour models; the digital encoding's codes).",
  },
  sStep: { title: "Step", note: "A step of the conversions making a stage, read off the stage's records: nothing converted again." },
  sOverridden: {
    title: "Your display as it is",
    note: "An encoding with what is given in its place: each field given chosen in it, in the fields' order, as a choice made in it is, the fields its locks move moving with it (a peak given to an sRGB curve moves its signal 1 there).",
  },
  sDisplay: {
    title: "Your display",
    note: "The display conversion into your display's encoding (what every colour the page draws goes through, from the encoding it is in; nothing from your display's own), and its light handed to the browser: one more conversion into Rec. 2100 PQ, D65, its SDR white at 203 cd/m², the PQ signal an HDR canvas is given.",
  },
  sDeltas: {
    title: "ΔE ITP",
    note: "BT.2124's difference in ICtCp (BT.2100): what was asked for and what the output holds, each the same look in ICtCp at the output's adopted white.",
  },
  sDiagram: {
    title: "Diagram",
    note: "A diagram's calculation, by its type: what it plots of a view's output, its formula's input and what changed on the way. Each type has its own sources (the library's Diagrams); the page draws what it gives.",
  },
  sCompile: { title: "Compile", note: "The formulas' language: math.js with the library's functions, the built-in ones and the names n, N, prev, pi, e, phi." },
  sDeclare: {
    title: "Declaration",
    note: "A formula's first line: the JSON naming its seeds and parameters.",
  },
  sBindFunctions: {
    title: "Bind functions",
    note: "The library's function texts, in its order, compiled and put under their names, each seeing the others: what the formulas call.",
  },
  sDescribeFunction: { title: "Function", note: "A function's text as its card shows it: written out, or why the formulas leave it out." },
} satisfies Record<string, Doc>;

export type DocKey = keyof typeof DOCS;
