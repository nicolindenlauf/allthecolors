/**
 * Every source the app cites, by key: whatever cites one does so as `cite` (science/described.ts), and
 * the page lists each with what cites it (science/cited.ts). Each link was
 * checked to resolve; a few publishers (ISO, Adobe, ACM, Taylor & Francis) answer scripts with 403.
 */
/** A source: its title, its address, and its name where a reference to it is drawn (ui/entry.tsx). */
export type Source = { title: string; href: string; short: string };
/** How far a citation was checked against its source: what in it is still to be checked (`verify`), and
 * whether it was checked only second-hand, against what quotes or implements the source rather than
 * the source itself (`secondHand`). Drawn with the citation where it is listed (ui/science.tsx). */
export type Checked = { verify?: string; secondHand?: true };
/** A citation as a link: its source's title and address, where in it, how far it was checked, and the
 * source's key where it is one the app cites (not one of your own). */
export type Link = { title: string; href: string; at?: string; source?: SourceKey } & Checked;

/** A source; its short name the title up to its first ", " or " (" unless given. */
const S = (title: string, href: string, short = title.split(/, | \(/)[0]): Source => ({ title, href, short });
/** An entry of the ICC's colour encoding registry. */
const registry = (name: string, href: string) => S(`ICC colour encoding registry: ${name}`, href, `ICC registry: ${name}`);

export const SOURCES = {
  // ── standards: architecture and vocabulary
  iso22028_1: S("ISO 22028-1:2016, Extended colour encodings, Part 1: Architecture and requirements", "https://www.iso.org/standard/68761.html"),
  iso22028_2: S("ISO 22028-2:2013, Extended colour encodings, Part 2: ROMM RGB", "https://www.iso.org/standard/56591.html"),
  cieIlv: S("CIE S 017:2020, International Lighting Vocabulary", "https://cie.co.at/e-ilv"),
  cie15: S("CIE 15:2018, Colorimetry", "https://cie.co.at/publications/colorimetry-4th-edition"),
  cie159: S("CIE 159:2004 (CIECAM02)", "https://cie.co.at/publications/colour-appearance-model-colour-management-systems-ciecam02"),
  luo2013: S("Luo and Li 2013, CIECAM02 and Its Recent Developments", "https://doi.org/10.1007/978-1-4419-6190-7_2"),
  cie248: S("CIE 248:2022 (CIECAM16)", "https://cie.co.at/publications/cie-2016-colour-appearance-model-colour-management-systems-ciecam16"),
  li2017: S("Li et al. 2017, CAM16 and CAT16", "https://doi.org/10.1002/col.22131"),
  icc: S("ICC.1:2022 (rendering intents; annex E: linear Bradford)", "https://www.color.org/specification/ICC.1-2022-05.pdf"),
  // ── the ICC's registry of colour image encodings (each entry: colour space, encoding, image state,
  // reference viewing environment, reference medium)
  iccSrgb: registry("sRGB", "https://registry.color.org/rgb-registry/srgb"),
  iccDisplayP3: registry("Display P3", "https://registry.color.org/rgb-registry/displayp3"),
  iccDciP3: registry("DCI P3", "https://registry.color.org/rgb-registry/dcip3"),
  iccAdobeRgb: registry("Adobe RGB (1998)", "https://registry.color.org/rgb-registry/adobergb"),
  iccRommRgb: registry("ROMM RGB", "https://registry.color.org/rgb-registry/rommrgb"),
  iccRimmRgb: registry("RIMM RGB", "https://registry.color.org/rgb-registry/rimmrgb"),
  iccScRgb: registry("scRGB", "https://registry.color.org/rgb-registry/scrgb"),
  iccBt709: registry("ITU-R BT.709", "https://registry.color.org/rgb-registry/bt709"),
  iccBt2020: registry("ITU-R BT.2020", "https://registry.color.org/rgb-registry/bt2020"),
  iccBt2100: registry("ITU-R BT.2100", "https://registry.color.org/rgb-registry/bt2100"),
  iccBgSrgb: registry("bg-sRGB", "https://registry.color.org/rgb-registry/bgsrgb"),
  iccSycc: registry("sYCC", "https://registry.color.org/rgb-registry/sycc"),
  iccScRgbNl: registry("scRGB-nl", "https://registry.color.org/rgb-registry/scrgb-nl"),
  iccErimmRgb: registry("ERIMM RGB", "https://registry.color.org/rgb-registry/erimmrgb"),
  iccEciRgb: registry("eciRGB", "https://registry.color.org/rgb-registry/ecirgb"),
  iccOpRgb: registry("opRGB", "https://registry.color.org/rgb-registry/oprgb"),
  iccSrgbSpec: S(
    "ICC, How to interpret the sRGB color space (specified in IEC 61966-2-1) for ICC profiles",
    "https://registry.color.org/rgb-registry/files/sRGB.pdf",
    "ICC sRGB interpretation",
  ),
  iccBgSrgbSpec: S(
    "ICC, Specification of bg-sRGB (from IEC 61966-2-1, amendment 1)",
    "https://registry.color.org/rgb-registry/files/bgsRGB.pdf",
    "ICC bg-sRGB specification",
  ),
  iccSyccSpec: S(
    "ICC, Specification of sYCC (from IEC 61966-2-1, amendment 1)",
    "https://registry.color.org/rgb-registry/files/sYCC.pdf",
    "ICC sYCC specification",
  ),
  iso18619: S("ISO 18619:2015, Image technology colour management: Black point compensation", "https://www.iso.org/standard/66111.html"),
  iccRommSpec: S("ICC, Specification of ROMM RGB (from ISO 22028-2:2013)", "https://color.org/chardata/rgb/ROMMRGB.pdf", "ICC ROMM RGB specification"),
  // ── video and HDR
  h273: S("ITU-T H.273 (coding-independent code points: primaries, transfer characteristics, matrix coefficients)", "https://www.itu.int/rec/T-REC-H.273"),
  bt601: S("ITU-R BT.601 (standard-definition television: 525 and 625 lines)", "https://www.itu.int/rec/R-REC-BT.601"),
  ebu3213: S(
    "EBU Tech 3213-E, EBU standard for chromaticity tolerances for studio monitors (1975)",
    "https://tech.ebu.ch/docs/tech/tech3213.pdf",
    "EBU Tech 3213",
  ),
  ebu3320: S("EBU Tech 3320, User requirements for video monitors in television production", "https://tech.ebu.ch/docs/tech/tech3320.pdf", "EBU Tech 3320"),
  bt709: S("ITU-R BT.709", "https://www.itu.int/rec/R-REC-BT.709"),
  bt1361: S("ITU-R BT.1361 (conventional and extended colour gamut systems; withdrawn)", "https://www.itu.int/rec/R-REC-BT.1361"),
  bt1886: S("ITU-R BT.1886", "https://www.itu.int/rec/R-REC-BT.1886"),
  bt2020: S("ITU-R BT.2020", "https://www.itu.int/rec/R-REC-BT.2020"),
  bt2035: S("ITU-R BT.2035 (HDTV reference viewing environment)", "https://www.itu.int/rec/R-REC-BT.2035"),
  bt2100: S("ITU-R BT.2100 (PQ, HLG, ICtCp)", "https://www.itu.int/rec/R-REC-BT.2100"),
  st2084: S("SMPTE ST 2084:2014 (PQ)", "https://doi.org/10.5594/SMPTE.ST2084.2014"),
  bt2390: S("Report ITU-R BT.2390 (HDR television, display mapping)", "https://www.itu.int/pub/R-REP-BT.2390"),
  bt2408: S("Report ITU-R BT.2408 (HDR reference white; annex 5: the EETF)", "https://www.itu.int/pub/R-REP-BT.2408"),
  bt2407: S("Report ITU-R BT.2407 (colour gamut conversion from BT.2020 to BT.709)", "https://www.itu.int/pub/R-REP-BT.2407"),
  bt2446: S("Report ITU-R BT.2446 (methods for conversion of HDR content to SDR and back)", "https://www.itu.int/pub/R-REP-BT.2446"),
  bt2124: S("ITU-R BT.2124 (ΔE ITP)", "https://www.itu.int/rec/R-REC-BT.2124"),
  bt2380: S("Report ITU-R BT.2380 (television colorimetry elements)", "https://www.itu.int/pub/R-REP-BT.2380"),
  st240: S("SMPTE ST 240:1999 (1125-line HDTV)", "https://doi.org/10.5594/SMPTE.ST240.1999"),
  st2085: S("SMPTE ST 2085:2015 (colour differences on X′Y′Z′)", "https://doi.org/10.5594/SMPTE.ST2085.2015"),
  rp177: S("SMPTE RP 177:1993", "https://doi.org/10.5594/SMPTE.RP177.1993"),
  dciDcss: S(
    "DCI, Digital Cinema System Specification (v1.0, 2005: the DCDM's X′Y′Z′, the reference projector; later versions defer to SMPTE ST 428-1)",
    "https://www.dcimovies.com/dci-specification/",
    "DCI Digital Cinema System Specification",
  ),
  rp431: S("SMPTE RP 431-2:2011 (D-Cinema reference projector: P3 primaries, DCI white)", "https://doi.org/10.5594/SMPTE.RP431-2.2011"),
  // ── RGB encodings
  srgb: S("IEC 61966-2-1 (sRGB)", "https://webstore.iec.ch/en/publication/6169"),
  iecScRgbCor1: S(
    "IEC 61966-2-2:2003, corrigendum 1 (annex B: scRGB-nl)",
    "https://cdn.standards.iteh.ai/samples/13394/5c1883e9a34c4cdcab2a28d35dfa1199/IEC-61966-2-2-2003-COR1-2003.pdf",
    "IEC 61966-2-2, corrigendum 1",
  ),
  spaulding2000: S(
    "Spaulding, Woolfe & Giorgianni 2000, Reference Input/Output Medium Metric RGB Color Encodings (RIMM/ROMM RGB)",
    "http://www.photo-lovers.org/pdf/color/romm.pdf",
    "Spaulding et al. 2000",
  ),
  colorInterop: S(
    "Color Interop Forum, An ID for Color Interop: colour space encodings for texture assets and CG rendering, and for displays",
    "https://github.com/AcademySoftwareFoundation/ColorInterop",
    "Color Interop Forum",
  ),
  cipaDc004: S(
    "CIPA DC-004-2020, Sensitivity of digital cameras (standard output sensitivity, as ISO 12232's)",
    "https://www.cipa.jp/std/documents/download_e.html?CIPA_DC-004-2020_E",
  ),
  adobeRgb: S("Adobe RGB (1998) Color Image Encoding", "https://www.adobe.com/digitalimag/pdfs/AdobeRGB1998.pdf", "Adobe RGB (1998)"),
  aces2065: S("Academy, ACES2065-1", "https://docs.acescentral.com/encodings/aces2065-1/", "ACES2065-1"),
  acescg: S("Academy, ACEScg", "https://docs.acescentral.com/encodings/acescg/", "ACEScg"),
  acescct: S("Academy, ACEScct", "https://docs.acescentral.com/encodings/acescct/", "ACEScct"),
  acescc: S("Academy, ACEScc", "https://docs.acescentral.com/encodings/acescc/", "ACEScc"),
  aces2: S(
    "Academy, ACES 2.0 output transforms: rendering overview",
    "https://docs.acescentral.com/system-components/output-transforms/technical-details/rendering-overview/",
    "ACES 2.0 output transforms",
  ),
  rgc: S("Academy, Reference Gamut Compression", "https://docs.acescentral.com/rgc/specification/", "ACES Reference Gamut Compression"),
  acesDocs: S("Academy, ACES documentation", "https://docs.acescentral.com/", "ACES documentation"),
  ocioAcesConfig: S(
    "Academy Software Foundation, OpenColorIO-Config-ACES (the ACES studio and CG configs)",
    "https://github.com/AcademySoftwareFoundation/OpenColorIO-Config-ACES",
    "OpenColorIO-Config-ACES",
  ),
  acesInput: S(
    "Academy Software Foundation, aces-input-and-colorspaces (camera vendors' input transforms)",
    "https://github.com/aces-aswf/aces-input-and-colorspaces",
    "ACES input transforms",
  ),
  // ── cameras' log encodings
  st2115: S(
    "SMPTE ST 2115:2019, Free Scale Gamut and Free Scale Log Characteristics of Camera",
    "https://pub.smpte.org/doc/st2115/20190312-pub/st2115-2019.pdf",
    "SMPTE ST 2115",
  ),
  arriLogC3: S(
    "ARRI, ALEXA Log C Curve: Usage in VFX (Brendel, 2017)",
    "https://www.arri.com/resource/blob/31918/66f56e6abb6e5b6553929edf9aa7483e/2017-03-alexa-logc-curve-in-vfx-data.pdf",
    "ARRI LogC3",
  ),
  arriLogC4: S(
    "ARRI, LogC4 Logarithmic Color Space Specification (2025)",
    "https://www.arri.com/resource/blob/278790/dc29f7399c1dc9553d329e27f1409a89/2022-05-arri-logc4-specification-data.pdf",
    "ARRI LogC4",
  ),
  sonySlog3: S(
    "Sony, Technical Summary for S-Gamut3.Cine/S-Log3 and S-Gamut3/S-Log3",
    "https://download.pro.sony/FNGP/protein/1237494271390/1237494271406.pdf",
    "Sony S-Log3",
  ),
  redLog3g10: S(
    "RED, White Paper on REDWideGamutRGB and Log3G10 (915-0187 Rev C)",
    "https://docs.red.com/955-0187/PDF/915-0187%20Rev-C%20%20%20RED%20OPS,%20White%20Paper%20on%20REDWideGamutRGB%20and%20Log3G10.pdf",
    "RED Log3G10",
  ),
  canonLog: S(
    "Canon, White Paper: Canon Log Gamma Curves (2018)",
    "https://downloads.canon.com/nw/learn/white-papers/cinema-eos/white-paper-canon-log-gamma-curves.pdf",
    "Canon Log",
  ),
  panasonicVlog: S(
    "Panasonic, V-Log/V-Gamut Reference Manual (2014)",
    "https://pro-av.panasonic.net/en/cinema_camera_varicam_eva/support/pdf/VARICAM_V-Log_V-Gamut.pdf",
    "Panasonic V-Log",
  ),
  appleLog2: S(
    "Apple, Apple Log 2 White Paper (2025; Apple Log's curve, Apple Wide Gamut)",
    "https://github.com/user-attachments/files/34268755/Apple_Log_2_White_Paper.pdf",
    "Apple Log 2",
  ),
  dwg: S(
    "Blackmagic Design, DaVinci Wide Gamut Intermediate",
    "https://documents.blackmagicdesign.com/InformationNotes/DaVinci_Resolve_17_Wide_Gamut_Intermediate.pdf",
    "DaVinci Wide Gamut Intermediate",
  ),
  resolve: S(
    "Blackmagic Design, DaVinci Resolve 20 Reference Manual, ch. 9",
    "https://documents.blackmagicdesign.com/UserManuals/DaVinci_Resolve_20_Reference_Manual.pdf",
    "DaVinci Resolve 20 Reference Manual",
  ),
  ocio: S("OpenColorIO documentation", "https://opencolorio.readthedocs.io/en/latest/"),
  ocioExposure: S(
    "OpenColorIO, its exposure op (light × 2^stops)",
    "https://github.com/AcademySoftwareFoundation/OpenColorIO/blob/main/src/OpenColorIO/ops/exposurecontrast/ExposureContrastOpGPU.cpp",
    "OpenColorIO's exposure op",
  ),
  openexr: S("OpenEXR (16-bit half float)", "https://openexr.com/en/latest/"),
  // ── colour models
  smith1978: S("Smith 1978, Color gamut transform pairs (HSV)", "https://doi.org/10.1145/965139.807361"),
  smith1996: S("Smith & Lyons 1996, HWB: a more intuitive hue-based color model", "https://doi.org/10.1080/10867651.1996.10487451"),
  hsluv: S("Boronine, HSLuv: the math", "https://www.hsluv.org/math/"),
  oklab: S("Ottosson 2020, Oklab", "https://bottosson.github.io/posts/oklab/"),
  jzazbz: S("Safdar et al. 2017, Jzazbz", "https://doi.org/10.1364/OE.25.015131"),
  css4: S("W3C CSS Color Module Level 4", "https://www.w3.org/TR/css-color-4/", "CSS Color 4"),
  css4Interpolation: S("W3C CSS Color 4, color interpolation", "https://www.w3.org/TR/css-color-4/#interpolation", "CSS Color 4: color interpolation"),
  css4Hsl: S("W3C CSS Color 4, HSL", "https://www.w3.org/TR/css-color-4/#the-hsl-notation", "CSS Color 4: HSL"),
  css4Hwb: S("W3C CSS Color 4, HWB", "https://www.w3.org/TR/css-color-4/#the-hwb-notation", "CSS Color 4: HWB"),
  css4Lab: S("W3C CSS Color 4, CIE Lab and LCH (D50)", "https://www.w3.org/TR/css-color-4/#lab-colors", "CSS Color 4: CIE Lab and LCH"),
  css4DisplayP3: S("W3C CSS Color 4, display-p3", "https://www.w3.org/TR/css-color-4/#predefined-display-p3", "CSS Color 4: display-p3"),
  csshdr: S("W3C CSS Color HDR (draft)", "https://drafts.csswg.org/css-color-hdr-1/", "CSS Color HDR"),
  // ── sequences and palettes
  glasbey2007: S("Glasbey et al. 2007, Colour displays for categorical images", "https://doi.org/10.1002/col.20327"),
  corput1935: S("van der Corput 1935, Verteilungsfunktionen II (Proc. KNAW 38, p. 1058)", "https://dwc.knaw.nl/DL/publications/PU00014607.pdf"),
  faure2015: S(
    "Faure, Kritzer & Pillichshammer 2015, From van der Corput to modern constructions of sequences for quasi-Monte Carlo rules",
    "https://arxiv.org/abs/1506.03764",
    "Faure et al. 2015",
  ),
  bruijnErdos1949: S("de Bruijn & Erdős 1949, Sequences of points on a circle", "https://www.renyi.hu/~p_erdos/1949-13.pdf"),
  ravenstein1989: S("van Ravenstein 1989, Optimal spacing of points on a circle", "https://www.fq.math.ca/Scanned/27-1/vanravenstein.pdf"),
  ihaka2003: S(
    "Ihaka 2003, Colour for Presentation Graphics (Proceedings of DSC 2003)",
    "https://www.r-project.org/conferences/DSC-2003/Proceedings/Ihaka.pdf",
  ),
  zeileis2009: S(
    "Zeileis, Hornik & Murrell 2009, Escaping RGBland: Selecting colors for statistical graphics",
    "https://doi.org/10.1016/j.csda.2008.11.033",
    "Zeileis et al. 2009",
  ),
  ravenstein1988: S("van Ravenstein 1988, The three gap theorem (Steinhaus conjecture)", "https://doi.org/10.1017/S1446788700031062"),
  // ── the rest
  fritsch1980: S("Fritsch & Carlson 1980, Monotone piecewise cubic interpolation", "https://doi.org/10.1137/0717021"),
  locus: S("CIE 1931 chromaticity coordinates of spectrum loci, 2° observer (CIE 018:2019)", "https://doi.org/10.25039/CIE.DS.mifmy4x4"),
  colorjs: S("Color.js", "https://colorjs.io/"),
  mathjs: S("math.js expression syntax", "https://mathjs.org/docs/expressions/syntax.html"),
} as const;

export type SourceKey = keyof typeof SOURCES;
