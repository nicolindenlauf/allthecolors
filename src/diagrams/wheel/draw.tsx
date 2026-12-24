/** The hue wheel drawn: 0° at the top, clockwise, a ring per encoding the view is in, your display's
 * added (from the inside out), each hue as pure as that encoding holds it; the colours
 * inside. */
import { useCallback, useMemo } from "react";
import type { Numbers } from "../../science/chain/chain.ts";
import { turn } from "../../science/encodings/index.ts";
import { isNoticeable } from "../../science/pipeline.ts";
import { canvasRgb, Diagram, drawIn, f1, fillOf, hatchIn, MARK, type Drawing } from "../../ui/diagram.tsx";
import { markItem, type Item } from "../../ui/legend.tsx";
import { contextOf, HDR_CANVASES, imageFor, putPixel } from "../../ui/hdr.tsx";
import { brightestIn, joined, labelOf, sameVolume, volumeOf } from "../output.ts";
import { ringIn, type Wheel } from "./index.ts";

const DEG = 180 / Math.PI;
const W = { size: 200, c: 100, ringOut: 96 };
/** 0° at the top, clockwise. */
const onWheel = (hue: number, r: number): [number, number] => [W.c + r * Math.sin(hue / DEG), W.c - r * Math.cos(hue / DEG)];
/** The ring image's pixels a unit, each way: the canvas mixes between them as it scales it. */
const SAMPLES = 2;

type Band = { inner: number; outer: number };
/** Each ring's radii, innermost first: one alone as wide as it always was, more sharing the room. */
const bandsOf = (n: number): Band[] => {
  const [width, gap] = n === 1 ? [12, 0] : [7, 2];
  return Array.from({ length: n }, (_, i) => {
    const outer = W.ringOut - (n - 1 - i) * (width + gap);
    return { outer, inner: outer - width };
  });
};

/** A ring as an image: each pixel its angle's colour, mixed between the two samples beside it in the
 * canvas's signal (PQ, or Display P3 sRGB-encoded), as the canvas mixes; a pixel past its band each
 * way, for the clip to cut. None where either can't be drawn. */
const ringImage = (colours: (Numbers | null)[], hdr: boolean, { inner, outer }: Band): HTMLCanvasElement => {
  const size = Math.round(W.size * SAMPLES);
  const image = imageFor(size, size, hdr);
  const n = colours.length;
  const [from, to] = [(inner - 1) * SAMPLES, (outer + 1) * SAMPLES];
  for (let row = 0; row < size; row++)
    for (let column = 0; column < size; column++) {
      const [dx, dy] = [column + 0.5 - size / 2, row + 0.5 - size / 2];
      const r = Math.hypot(dx, dy);
      if (r < from || r > to) continue;
      // Its hue (0° at the top, clockwise) in samples, sample i at i + 0.5.
      const f = turn(Math.atan2(dx, -dy) * DEG) * (n / 360) - 0.5;
      const i = Math.floor(f);
      const [a, b, t] = [colours[(i + n) % n], colours[(i + 1) % n], f - i];
      if (a === null || b === null) continue;
      putPixel(
        image,
        row * size + column,
        a.map((v, k) => v + t * (b[k] - v)),
        hdr,
      );
    }
  const made = document.createElement("canvas");
  [made.width, made.height] = [size, size];
  contextOf(made, hdr).putImageData(image, 0, 0);
  return made;
};

const WheelDiagram: Drawing<Wheel> = ({ value, screen, scale }) => {
  const many = value.marks.length > 32;
  const radius = many ? 2.5 : 4.5;
  const hdr = HDR_CANVASES;
  // Your display's ring: its role beside the one of its encoding, else a ring of its own, outermost;
  // none while it is invalid (its hues can't be read, and nothing is drawn on it).
  const rings = useMemo(() => {
    const yours = screen.invalid === null ? volumeOf(screen.encoding, value.peak) : null;
    if (yours === null) return value.rings;
    return joined(
      value.rings,
      "your display",
      ({ volume }) => sameVolume(volume, yours),
      () => ringIn(yours, value.form),
    );
  }, [value.rings, value.form, value.peak, screen.encoding, screen.invalid]);
  const bands = useMemo(() => bandsOf(rings.length), [rings.length]);
  const spoke = (bands[0]?.inner ?? W.ringOut) - 9;
  // Each hue as pure and bright as its encoding holds it, as your screen shows that.
  const images = useMemo(
    () =>
      rings.map(({ of: { ring, volume } }, i) => {
        const drawn = drawIn(volume.encoding, screen);
        const colours = ring.map((xy) => canvasRgb(drawn(brightestIn(xy, volume, true)), hdr));
        return { image: ringImage(colours, hdr, bands[i]), undrawn: colours.includes(null) };
      }),
    [rings, bands, screen, hdr],
  );
  const drawn = useMemo(() => drawIn(value.output, screen), [value.output, screen]);
  const marks = useMemo(() => value.marks.map((mark) => fillOf(drawn(mark.xyz))), [value.marks, drawn]);
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      images.forEach(({ image, undrawn }, i) => {
        const { inner, outer } = bands[i];
        ctx.save();
        ctx.beginPath();
        ctx.arc(W.c, W.c, outer, 0, 2 * Math.PI);
        ctx.moveTo(W.c + inner, W.c);
        ctx.arc(W.c, W.c, inner, 0, 2 * Math.PI);
        ctx.clip("evenodd");
        if (undrawn) {
          ctx.fillStyle = hatchIn(ctx);
          ctx.fillRect(0, 0, W.size, W.size);
        }
        ctx.drawImage(image, 0, 0, W.size, W.size);
        ctx.restore();
      });
      value.marks.forEach((mark, i) => {
        if (mark.hue === null) return;
        const [x, y] = onWheel(mark.hue, spoke);
        ctx.strokeStyle = marks[i] ?? hatchIn(ctx);
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(W.c, W.c);
        ctx.lineTo(x, y);
        ctx.stroke();
      });
      value.marks.forEach((mark, i) => {
        const [x, y] = mark.hue === null ? [W.c, W.c] : onWheel(mark.hue, spoke);
        ctx.fillStyle = marks[i] ?? hatchIn(ctx);
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, 2 * Math.PI);
        ctx.fill();
      });
    },
    [value, images, bands, spoke, marks, radius],
  );
  const items = (): Item[] => [
    ...value.marks.map((mark, i) =>
      markItem(
        i,
        mark,
        mark.hue === null ? "a grey: no hue" : `hue ${mark.hue.toFixed(1)}° in ${value.name}`,
        mark.hue === null ? [W.c, W.c] : onWheel(mark.hue, spoke),
        radius,
      ),
    ),
    { name: "greys", what: "no hue", shape: { at: [W.c, W.c], r: 2.5 } },
    ...rings.map(({ roles, of }, i) => ({
      name: labelOf(roles, of.name),
      what: "its colour gamut: each hue as pure as it holds it",
      shape: { centre: [W.c, W.c] as const, ...bands[i] },
    })),
  ];
  return (
    <Diagram width={W.size} height={W.size} scale={scale} draw={draw} items={items} label={`Hues in ${value.name}`}>
      {value.marks.map((mark, i) => {
        const [x, y] = mark.hue === null ? [W.c, W.c] : onWheel(mark.hue, spoke);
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
      <circle cx={W.c} cy={W.c} r={2.5} className="fill-ink" />
    </Diagram>
  );
};

export default WheelDiagram;
