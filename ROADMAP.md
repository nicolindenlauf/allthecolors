# Roadmap

Open work only. What a source still has to confirm isn't here: it is a `verify` on that citation, yellow in the page's Science section.

## 1. Images, then video

A picture through a pipeline instead of a palette: the same encodings, conversions and engine, for millions of colours. The model fits as it is (an image's colours share one encoding, stored once); what is missing is around it. In this order:

1. **Exact or fast.** A view's setting, fast unless set: exact is the engine as it is (CPU, 64-bit floats), fast the same conversion as a shader (WebGPU, 32-bit). It applies to pictures and video; palettes are always exact.
   - **One engine:** formulas and chains are read into one intermediate form, and both the JavaScript and the shader are made from it. The reference values test both.
   - **How far apart:** PQ decoded and encoded again on the GPU was off by at most 0.02 of a 10-bit step and 0.07 of a 12-bit one; about 3 % of values landed on another 16-bit code. A whole conversion adds to that: to measure, and to say beside the setting.
   - **Who does what:** the sheet works out what changes only with a setting: the file's encoding, the pipeline and its checks, and the finished conversion, as a shader's text and its numbers. No pixel goes through it. Fast, one worker of the app's own runs that conversion, a picture once, a video frame by frame as the browser decodes it: to the GPU, through the shader, onto the page (5). The sheet can't be that loop: its formulas answer at once, a decoder and a GPU later; its values are copied to the page, a frame should stay on the GPU; and 60 frames a second would be 60 recalculations.
   - **Exact needs something new of corollary,** fast doesn't. Colours don't depend on each other, so the cores can share a picture, but corollary's workers don't do that by themselves: a value is one worker's, under its time limit, and is copied to the page. To agree on first: corollary runs a job of the app's in parts on its workers, after what the sheet needs, handing arrays over instead of copying them. A second set of workers beside its own would be the other way.
   - **How fast:** exact, 50 000 to 270 000 colours a second on one core, 30 to 160 s for a 4K picture. Fast, 0.23 ms on an RTX 5090, for a hand-written shader of a conversion's weight.
   - **What doesn't translate as it is:** curves undone by searching, and CSS's gamut mapping, need loops of a fixed length; ACES 2.0 its tables uploaded and its code written for both.
   - **Where there is no WebGPU,** fast can't be chosen, and says why. On by default (gpuweb's implementation status, December 2026): Chromium on Windows, macOS and most of Android, on Linux with Intel Gen 12 or NVIDIA under Wayland; Safari 26; Firefox on Windows and on Macs with Apple silicon.
2. **Lookup tables** (1D and 3D) as one more element of a chain, as `.cube` and CLF files hold them. Measured displays and print profiles need the same.
3. **Reading a picture's numbers.** The browser's own decoder gives a 16-bit PNG as 8 bits (Chromium 159), so PNG, OpenEXR and TIFF need readers of their own. 8-bit JPEG and PNG may go through the browser, once it is checked that it leaves their numbers alone.
4. **Its encoding, from the file.** What the file says is read, the encoding made from it shown, and any other can be chosen instead, which wins, as in Resolve. A file that says nothing is asked about each time, the likeliest encoding chosen beforehand and marked as a guess.
   - **Codes:** H.273's four numbers (primaries, transfer, matrix, range) in PNG's cICP, MP4's and MOV's `colr`, Matroska, and the video stream itself. Each block names its codes as data, and the library's encoding that has them all is the base. Several may fit, and one code may mean two things: transfer 1 is BT.709's camera curve, and its pictures are shown through BT.1886.
   - **Order in PNG** (PNG 3, table 1): cICP, then iCCP, then sRGB, then cHRM with gAMA; the first one there counts, alone.
   - **The mastering display** (PNG's mDCV, video's ST 2086): its white, black and primaries are the reference medium's fields. The bit depth is the file's.
   - **ICC profiles:** those of a matrix and curves fit the model; those of tables need 2. OpenEXR gives chromaticities, and is linear.
   - **What no such code says:** a camera's log curve (H.273 has none of them), and the viewing environment. The first is asked, the second is the base encoding's.
5. **A view of a picture:** an image in place of the generator, drawn in HDR canvases, large, with what each step moved, by pixel.
   - **To check on an HDR screen:** what the GPU draws. The page's canvases take the PQ signal itself (`src/ui/hdr.tsx`), a WebGPU canvas only sRGB or Display P3, extended above their white (W3C's WebGPU, GPUCanvasConfiguration).
6. **Writing the result,** tagged with its encoding, in its bit depth: a picture always exact, whatever its view is set to; video fast, or exact if asked.
7. **Video:** the same frame by frame, fast. Set to exact, it plays fast, and the frame it is stopped at is exact.
   - **Its numbers do reach us.** WebCodecs' `VideoFrame.copyTo` gave 10-bit VP9 and AV1 as `I420P10`, every value equal to ffmpeg's (Chromium 159, decoded on the CPU). WebGPU's own import is no way: it gives sRGB or Display P3, converted by the browser.
   - **It keeps up, just:** 4K AV1 in 10 bits, decoded, copied, uploaded and converted ran at 62 frames a second, without drawing. Decoding alone ran at 141; copying a frame takes 4.5 ms, uploading it 1.8 ms.
   - **Not seen working:** decoding on the graphics card, and HEVC, neither of which the headless Chromium here offered. To check in a real window. ProRes and camera raw formats browsers don't decode.
   - **Its tags are read from the file, not from the frame:** where a stream left its primaries and transfer unspecified, the frame said BT.709. Mediabunny (MPL-2.0) opens MP4, MOV, MKV and WebM, but gives only the few codes WebCodecs has names for, and no mastering display.
   - **Chroma subsampling,** which nearly all video has, is undone while reading, before the first step, from a pixel's neighbours and where H.273 places the samples; the engine itself never sees it. UNSUPPORTED.md then rules it out only for what is written.

## 2. Print, and gamuts no primaries bound

The model knows a gamut only as primaries. A print's is a solid given by its most chroma at each lightness and hue. Until that fits, the ICC PCS borrows ROMM RGB's primaries, which its diagrams show and a mapping would clip to. In this order:

1. **A gamut given by its boundary:** most C\*ab per L\* and hue, relative to the medium's white, interpolated linearly. First one: the ICC's reference medium gamut (ICC.1:2022 6.3.3.3, tables 9 and 10; a "fuzzy" target of the perceptual intent, not one to clip to). Mappings working on a gamut's RGB have to require primaries. To decide with it: whether CSS's lab, lch, oklab, oklch and xyz, which CSS doesn't bound, have a gamut at all.
2. **Reflection media:** a print's light is the illuminance times the reflectance, over π. ISO 3664's P2 (500 lx, D50) on the reference medium's 89 % white gives the PCS's 141.6 cd/m²; its P1 (2000 lx) 566.6. White is the paper's, black the darkest ink's.
3. **Mapping into a boundary:** CIE 156's HPMINDE and SGCK, named as what they are: references for evaluating gamut mapping, not the ICC's perceptual intent.
4. **CMYK:** a print condition is measured (FOGRA51, FOGRA52, CRPC1 to 7), and real pipelines run it as an ICC output profile (AToB1, BToA1). A colour has as many coordinates as its model, so CMYK's four fit; what is missing is a table of four dimensions (1.2 has up to three). Whether the library may ship the profiles is to check.

## 3. Later

- **A display's full-screen peak.** An OLED gives less light the more of it is lit; one medium white can't say so.
- **Measured display response,** once there are lookup tables (1.2). Then either it or the system's profile corrects the panel, never both.
- **BT.2446 method B.** The report gives its curves only as figures. Needs the BBC's formulas.
- **ACES, OCIO and Resolve names** in `terminology.ts`: not all checked against their documentation.

## 4. Sources to get

- For what is there: CIE 15:2018, IEC 61966-2-1 (sRGB), CIE 248:2022, SMPTE RP 431-2 and RP 177 in full.
- For print: ISO 3664, 13655, 12647-2, 12642-2, 15339-2, 12640-3, CIE 156, Morovič and Luo 2000 (Color Research and Application 25(6)). ICC.1:2022 and the ICC's registry of print conditions are free online.
