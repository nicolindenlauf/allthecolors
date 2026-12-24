/** The chromaticity diagram drawn: the spectrum locus filled with the colours the output holds (the
 * horseshoe), the gamuts of the encodings the view is in and your display's, and the view's colours
 * over it. */
import { useCallback, useEffect, useMemo, useState } from "react";
import d65 from "../../blocks/white/d65.ts";
import type { Xy } from "../../science/linear.ts";
import { LOCUS, locusAt } from "../../science/locus.ts";
import { isNoticeable } from "../../science/pipeline.ts";
import { canvasRgb, Diagram, drawIn, f1, fillOf, hatchIn, MARK, type Drawing } from "../../ui/diagram.tsx";
import { markItem, type Item } from "../../ui/legend.tsx";
import type { YourDisplay } from "../../ui/display.tsx";
import { contextOf, HDR_CANVASES, imageFor, putPixel } from "../../ui/hdr.tsx";
import { brightestIn, gamutOf, joined, labelOf, primariesName, samePrimaries, type Volume } from "../output.ts";
import type { Chromaticity } from "./index.ts";
import { projectionOf, type Projection } from "./projections.ts";

/** Where a plane's coordinates land in the diagram's units: its second axis on the right, the
 * blue-green edge's wavelengths need the left. */
const frameOf = (plane: Projection) => {
  const [left, top] = [14, 4];
  return {
    w: left + plane.max[0] * plane.scale + 26,
    h: top + plane.max[1] * plane.scale + 18,
    px: (a: number) => left + a * plane.scale,
    py: (b: number) => top + (plane.max[1] - b) * plane.scale,
  };
};
/** A chromaticity on a plane's frame. */
const placeOf = (plane: Projection) => {
  const frame = frameOf(plane);
  return (xy: Xy): Xy => {
    const [a, b] = plane.to(xy);
    return [frame.px(a), frame.py(b)];
  };
};

const WAVELENGTHS = [460, 480, 490, 500, 510, 520, 540, 560, 580, 600, 620];
const locusPaths = new Map<Projection, string>();
const locusPath = (plane: Projection) => {
  let path = locusPaths.get(plane);
  if (path === undefined) {
    const at = placeOf(plane);
    path = `${LOCUS.map((p, i) => {
      const [x, y] = at([p.x, p.y]);
      return `${i ? "L" : "M"}${f1(x)} ${f1(y)}`;
    }).join("")}Z`;
    locusPaths.set(plane, path);
  }
  return path;
};

/** How many samples of the horseshoe a drawing's unit takes, each way, the canvas mixing between
 * them: ΔE ITP under 1 from each pixel's own colour for 99% of it (measured: SDR and HDR outputs and
 * displays, both planes), more only along the creases of the output's gamut. */
const SAMPLES = 1.5;

/** The samples of each row within the locus, one more each way for the canvas to mix with: the first
 * and the last (none: first > last). */
const spansOf = (plane: Projection, w: number, h: number): [first: number, last: number][] => {
  const spans = Array.from({ length: h }, (): [number, number] => [Infinity, -Infinity]);
  const points = LOCUS.map((p) => {
    const [a, b] = plane.to([p.x, p.y]);
    return [(a / plane.max[0]) * w - 0.5, (1 - b / plane.max[1]) * h - 0.5];
  });
  points.forEach(([x1, y1], i) => {
    const [x2, y2] = points[(i + 1) % points.length];
    const [top, bottom] = [Math.min(y1, y2), Math.max(y1, y2)];
    for (let row = Math.max(0, Math.floor(top) - 1); row <= Math.min(h - 1, Math.ceil(bottom) + 1); row++)
      // Where the edge is in the rows beside this one, and between them.
      for (const y of [row - 1, row + 1]) {
        const x = y1 === y2 ? x1 : x1 + ((Math.min(Math.max(y, top), bottom) - y1) / (y2 - y1)) * (x2 - x1);
        spans[row][0] = Math.min(spans[row][0], Math.max(0, Math.floor(x) - 1));
        spans[row][1] = Math.max(spans[row][1], Math.min(w - 1, Math.ceil(x) + 1));
      }
  });
  return spans;
};

/** The nearest a chromaticity can be (the samples just outside the locus). */
const possible = ([x, y]: Xy): Xy => {
  const [a, b] = [Math.max(x, 0), Math.max(y, 1e-4)];
  return a + b > 1 ? [a / (a + b), b / (a + b)] : [a, b];
};

/** The horseshoe for a view: each chromaticity as bright as the view can send it up to its
 * backdrop's ceiling (brightestIn), drawn from the output through your display conversion. One
 * image per volume, screen and plane, whatever size it is drawn at. An SDR canvas clips it to SDR
 * white and Display P3, as CSS colours are. Made a row at a time. `undrawn`: whether some of it can't be
 * drawn, and is left out. */
type Horseshoe = { image: HTMLCanvasElement; undrawn: boolean };
function* horseshoeOf(v: Volume, screen: YourDisplay, plane: Projection): Generator<void, Horseshoe> {
  const [w, h] = [Math.round(plane.max[0] * plane.scale * SAMPLES), Math.round(plane.max[1] * plane.scale * SAMPLES)];
  const hdr = HDR_CANVASES;
  const drawn = drawIn(v.encoding, screen);
  const image = imageFor(w, h, hdr);
  let undrawn = false;
  for (const [row, [first, last]] of spansOf(plane, w, h).entries()) {
    const b = (1 - (row + 0.5) / h) * plane.max[1];
    for (let column = first; column <= last; column++) {
      const xy = possible(plane.from([((column + 0.5) / w) * plane.max[0], b]));
      const colour = canvasRgb(drawn(brightestIn(xy, v)), hdr);
      if (colour === null) undrawn = true;
      else putPixel(image, row * w + column, colour, hdr);
    }
    yield;
  }
  const made = document.createElement("canvas");
  [made.width, made.height] = [w, h];
  contextOf(made, hdr).putImageData(image, 0, 0);
  return { image: made, undrawn };
}

const horseshoes = new Map<string, Horseshoe>();
/** How long the horseshoe is made for at a time (ms): under a frame, as it takes many. */
const SLICE = 8;
/** The diagram as drawn: a value on your display, with its horseshoe (null: none yet), and whether a
 * horseshoe is being made for the next. */
type Made = { value: Chromaticity; screen: YourDisplay; backdrop: Horseshoe | null; making: boolean };

/** The diagram drawn once all of it is there: its horseshoe is made while nothing waits for it, and
 * until it is, the diagram stays as it was (its colours, gamuts and plane too, so it changes once);
 * before the first, it is drawn without one. */
const useMade = (value: Chromaticity, screen: YourDisplay): Made => {
  const v = value.volume;
  const plane = projectionOf(value.projection);
  const key = useMemo(() => JSON.stringify([v, screen.encoding, screen.choice, plane.id]), [v, screen, plane]);
  // Its own, so another diagram emptying the store doesn't take it away.
  const [own, setOwn] = useState<{ key: string; image: Horseshoe } | null>(null);
  const image = v === null ? null : own?.key === key ? own.image : horseshoes.get(key);
  useEffect(() => {
    if (v === null) return;
    const show = (image: Horseshoe) => setOwn({ key, image });
    const made = horseshoes.get(key);
    if (made !== undefined) return show(made);
    const rows = horseshoeOf(v, screen, plane);
    const work = () => {
      for (const until = performance.now() + SLICE; performance.now() < until;) {
        const { done, value } = rows.next();
        if (!done) continue;
        if (horseshoes.size > 16) horseshoes.clear();
        horseshoes.set(key, value);
        return show(value);
      }
      timer = setTimeout(work);
    };
    let timer = setTimeout(work);
    return () => clearTimeout(timer);
    // (its key says all it is made of)
  }, [key]);
  const whole = useMemo(() => (image === undefined ? null : { value, screen, backdrop: image, making: false }), [value, screen, image]);
  const [last, keep] = useState<Made | null>(null);
  if (whole !== null && whole !== last) keep(whole);
  return whole ?? { ...(last ?? { value, screen, backdrop: null }), making: true };
};

/** A plane's axes, the locus and its wavelengths, D65. */
const ProjectionFrame = ({ plane, compact }: { plane: Projection; compact: boolean }) => {
  const frame = frameOf(plane);
  const at = placeOf(plane);
  const [aMax, bMax] = plane.max;
  const [white] = [at(d65.xy)];
  return (
    <>
      <line x1={frame.px(0)} y1={frame.py(0)} x2={frame.px(aMax)} y2={frame.py(0)} className="stroke-line" />
      <line x1={frame.px(aMax)} y1={frame.py(0)} x2={frame.px(aMax)} y2={frame.py(bMax)} className="stroke-line" />
      {!compact &&
        plane.ticks[0].map((a) => (
          <text key={`a${a}`} x={frame.px(a)} y={frame.py(0) + 12} textAnchor="middle">
            {a}
          </text>
        ))}
      {!compact &&
        plane.ticks[1].map((b) => (
          <text key={`b${b}`} x={frame.px(aMax) + 5} y={frame.py(b)} dominantBaseline="middle">
            {b}
          </text>
        ))}
      <path d={locusPath(plane)} className="fill-none stroke-muted" />
      {WAVELENGTHS.map((nm) => {
        const p = locusAt(nm);
        const [px, py] = at([p.x, p.y]);
        const [dx, dy] = [px - white[0], py - white[1]];
        const len = Math.hypot(dx, dy);
        const [ux, uy] = [dx / len, dy / len];
        return (
          <g key={nm}>
            <line x1={f1(px)} y1={f1(py)} x2={f1(px + ux * 4)} y2={f1(py + uy * 4)} className="stroke-muted" />
            {!compact && (
              <text x={f1(px + ux * 13)} y={f1(py + uy * 13)} textAnchor="middle" dominantBaseline="middle">
                {nm}
              </text>
            )}
          </g>
        );
      })}
    </>
  );
};

/** How each outline is drawn: the output's gamut, your display's, the others', the output's primaries. */
type Outline = "output" | "yours" | "other" | "container";
const OUTLINES: Record<Outline, string> = {
  output: "stroke-ink stroke-2",
  yours: "stroke-ink stroke-[1.25]",
  other: "stroke-ink stroke-[1.25]",
  container: "stroke-muted stroke-[1.25]",
};

const ChromaticityDiagram: Drawing<Chromaticity> = ({ value: next, screen: nextScreen, scale, compact = false }) => {
  const { value, screen, backdrop, making } = useMade(next, nextScreen);
  const plane = projectionOf(value.projection);
  const frame = useMemo(() => frameOf(plane), [plane]);
  const at = useMemo(() => placeOf(plane), [plane]);
  const drawn = useMemo(() => drawIn(value.output, screen), [value.output, screen]);
  const marks = useMemo(() => value.marks.map((mark) => fillOf(drawn(mark.xyz))), [value.marks, drawn]);
  const many = value.marks.length > 32;
  const radius = many ? 2.5 : 3.5;
  // Your display's gamut: its role beside the gamut of its primaries, else an outline of its own; the
  // output's primaries last, where they differ from its gamut.
  const outlines = useMemo(() => {
    const yours = gamutOf(screen.encoding)?.primaries;
    const all =
      yours === undefined
        ? value.gamuts
        : joined(
            value.gamuts,
            "your display",
            (gamut) => samePrimaries(gamut, yours),
            () => yours,
          );
    const gamuts = all.map(({ roles, of }) => ({
      primaries: of,
      text: labelOf(roles, primariesName(of)),
      style: (roles.includes("output") ? "output" : roles.every((role) => role === "your display") ? "yours" : "other") as Outline,
    }));
    const container = value.container;
    return container === null
      ? gamuts
      : [...gamuts, { primaries: container, text: `output primaries (${primariesName(container)})`, style: "container" as Outline }];
  }, [value.gamuts, value.container, screen.encoding]);
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      ctx.save();
      ctx.beginPath();
      LOCUS.forEach((p, i) => {
        const [x, y] = at([p.x, p.y]);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      });
      ctx.closePath();
      ctx.clip();
      if (backdrop !== null) {
        const place = [frame.px(0), frame.py(plane.max[1]), plane.max[0] * plane.scale, plane.max[1] * plane.scale] as const;
        if (backdrop.undrawn) {
          ctx.fillStyle = hatchIn(ctx);
          ctx.fillRect(...place);
        }
        ctx.drawImage(backdrop.image, ...place);
      }
      ctx.restore();
      value.marks.forEach((mark, i) => {
        if (mark.xy === null) return;
        const [x, y] = at(mark.xy);
        ctx.fillStyle = marks[i] ?? hatchIn(ctx);
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, 2 * Math.PI);
        ctx.fill();
      });
    },
    [value, marks, backdrop, radius, plane, frame, at],
  );
  const white = at(value.white);
  const items = (): Item[] => [
    ...value.marks.flatMap((mark, i) => {
      if (mark.xy === null) return [];
      const [a, b] = plane.to(mark.xy);
      return [markItem(i, mark, `${plane.axes[0]} ${a.toFixed(4)}, ${plane.axes[1]} ${b.toFixed(4)}`, at(mark.xy), radius)];
    }),
    { name: "white", what: "the output's medium white", shape: { at: white, r: 2.5 } },
    ...outlines.map(({ text, style, primaries: { red, green, blue } }) => ({
      name: text,
      what: style === "container" ? "what its numbers can reach, not what its medium shows" : "its colour gamut",
      shape: { lines: [[red, green, blue, red].map(at)] },
    })),
    { name: "spectrum locus", what: "the edge of the visible colours", shape: { lines: [[...LOCUS, LOCUS[0]].map(({ x, y }) => at([x, y]))] } },
  ];
  return (
    <Diagram
      width={frame.w}
      height={frame.h}
      scale={scale}
      draw={draw}
      items={items}
      label={`The colours on the ${plane.name.standard} chromaticity diagram`}
      calculating={making}
    >
      <desc>
        {plane.name.standard}, as the display shows the colours. Horseshoe: every visible chromaticity the output holds (white added outside its gamut), as
        bright as its backdrop asks (its brightest colour, or the most the output takes). Outlines: the colour gamut of each encoding the view is in, bold the
        output's, dashed your display's ({screen.name}), thin the input's and working one's; muted, the output's primaries where they differ. All drawn as your
        display can show it. Dashed circle: a colour noticeably moved by gamut mapping or the output's values.
      </desc>
      <ProjectionFrame plane={plane} compact={compact} />
      <circle cx={white[0]} cy={white[1]} r={2.5} className="fill-none stroke-ink" />
      {outlines.map((outline, i) => {
        const points = [outline.primaries.red, outline.primaries.green, outline.primaries.blue].map(at);
        return (
          // Bold: the output's gamut; dashed: your display's; thin: the others'; muted: the output's primaries.
          <polygon
            key={i}
            points={points.map(([x, y]) => `${f1(x)},${f1(y)}`).join(" ")}
            className={`fill-none ${OUTLINES[outline.style]}`}
            strokeDasharray={outline.style === "yours" ? "4 2.5" : undefined}
          />
        );
      })}
      {value.marks.map((mark, i) => {
        if (mark.xy === null) return null;
        const [x, y] = at(mark.xy);
        return (
          <circle
            key={i}
            cx={f1(x)}
            cy={f1(y)}
            r={radius}
            className={MARK}
            strokeWidth={many ? 0.5 : 1}
            strokeDasharray={isNoticeable(mark.moved) ? "2 1.5" : undefined}
          />
        );
      })}
    </Diagram>
  );
};

export default ChromaticityDiagram;
