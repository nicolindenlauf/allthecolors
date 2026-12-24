/**
 * The volume: a view's colours in three dimensions, brightness too, among the solids they live in:
 * the colour gamut of each encoding the view is in (edges; the output's black to peak, a translucent
 * surface too), the output's primaries where they differ (edges), and your display's (dashed edges),
 * with the neutral axis.
 * In ITP (BT.2124: I up, T and P across, a distance ΔE ITP ÷ 720) or OKLab (white at 203 cd/m²).
 *
 * Every point is placed by its light (brightness is a dimension here; the conversions' engine puts it
 * in ITP or OKLab: spaces.ts placeIn) and drawn from the output through your display conversion, as
 * every colour on the page is (ui/diagram.tsx canvasRgb). three.js draws it, loaded only once a
 * volume is shown, with one renderer for every volume on the page (browsers allow only a few WebGL
 * contexts): into a float target whose colours are already the canvas's own (the PQ signal, or
 * Display P3), read back into the same kind of canvas the swatches use (ui/hdr.tsx), so it is HDR
 * exactly where they are. Drag to turn it, scroll to zoom, drag with the right button to move it,
 * right-click to reset: every volume in the same space with it.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type * as Three from "three";
import type { OrbitControls as Orbit } from "three/examples/jsm/controls/OrbitControls.js";
import { figuresOf } from "../../science/encodings/index.ts";
import { xyToXYZ, type Vec3, type Xy } from "../../science/linear.ts";
import { isNoticeable } from "../../science/pipeline.ts";
import { canvasRgb, DPR, drawIn, FRAME, hatchIn, useWidth, type Drawing } from "../../ui/diagram.tsx";
import type { YourDisplay } from "../../ui/display.tsx";
import { contextOf, HDR_CANVASES, imageFor } from "../../ui/hdr.tsx";
import { Legend, markItem, type Item } from "../../ui/legend.tsx";
import { fmt } from "../../ui/look.ts";
import { joined, labelOf, primariesName, rgbOn, type Solid } from "../output.ts";
import { boundsOf, sameBounds, solidName, type VolumeView } from "./index.ts";
import { placeIn, spaceOf } from "./spaces.ts";

// ─────────────────────────────────────────────────────────────── three.js, once

type Lib = { THREE: typeof Three; OrbitControls: typeof Orbit };
let loading: Promise<Lib> | null = null;
const loadThree = () =>
  (loading ??= Promise.all([import("three"), import("three/examples/jsm/controls/OrbitControls.js")]).then(([THREE, controls]) => {
    // Colours here are the canvas's own (PQ signal or P3): nothing converts them.
    THREE.ColorManagement.enabled = false;
    return { THREE, OrbitControls: controls.OrbitControls };
  }));

/** Every volume's renderer: one WebGL context for the page (null where the browser has no WebGL). */
let shared: Three.WebGLRenderer | null | undefined;
const rendererOf = ({ THREE }: Lib) => {
  if (shared === undefined) {
    try {
      shared = new THREE.WebGLRenderer({ canvas: document.createElement("canvas"), antialias: false, alpha: true });
      shared.toneMapping = THREE.NoToneMapping;
      shared.outputColorSpace = THREE.LinearSRGBColorSpace;
    } catch {
      shared = null;
    }
  }
  return shared;
};

// ─────────────────────────────────────────────────────────────── the scene

/** A solid's light at RGB (0–1 each). */
const solidLight = (solid: Solid) => {
  const { back } = rgbOn(solid);
  return (rgb: Vec3) => back(rgb) as Vec3;
};

/** The cube's twelve edges, each from a corner along one channel. */
const EDGES: [Vec3, number][] = [
  [[0, 0, 0], 0],
  [[0, 0, 0], 1],
  [[0, 0, 0], 2],
  [[1, 0, 0], 1],
  [[1, 0, 0], 2],
  [[0, 1, 0], 0],
  [[0, 1, 0], 2],
  [[0, 0, 1], 0],
  [[0, 0, 1], 1],
  [[1, 1, 0], 2],
  [[1, 0, 1], 1],
  [[0, 1, 1], 0],
];
const EDGE_STEPS = 32;
const FACE_STEPS = 16;

/** What is drawn, for the legend: lines, named, and each colour's place, in its marks' order. */
type Line = { name: string; what: string; lines: Vec3[][] };
/** What stands for a colour that can't be drawn: below any there is, so that what it is over or under stays
 * so, and it is hatched once it is a pixel. */
const UNDRAWN: Vec3 = [-1, -1, -1];
type Built = { group: Three.Group; centre: Vec3; radius: number; lines: Line[]; dots: Vec3[]; size: number; dispose: () => void };

const build = ({ THREE }: Lib, value: VolumeView, screen: YourDisplay, hdr: boolean, compact: boolean): Built => {
  const place = placeIn(spaceOf(value.space), value.output);
  const drawn = drawIn(value.output, screen);
  const colour = (xyz: Vec3) => canvasRgb(drawn(xyz), hdr) ?? UNDRAWN;
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(thing: T) => (disposables.push(thing), thing);
  const box = new THREE.Box3();
  const grow = (p: Vec3) => box.expandByPoint(new THREE.Vector3(...p));

  // Edges: polylines along the cube's edges, each point its own light.
  const edges = (solid: Solid, dashed: boolean, opacity: number) => {
    const light = solidLight(solid);
    const lines: Vec3[][] = [];
    for (const [corner, channel] of EDGES) {
      const along: Vec3[] = [];
      const colours: number[] = [];
      for (let s = 0; s <= EDGE_STEPS; s++) {
        const rgb = [...corner] as Vec3;
        rgb[channel] = s / EDGE_STEPS;
        const xyz = light(rgb);
        const p = place(xyz);
        grow(p);
        along.push(p);
        colours.push(...colour(xyz));
      }
      lines.push(along);
      const geometry = keep(new THREE.BufferGeometry());
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(along.flat(), 3));
      geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
      const material = keep(
        dashed
          ? new THREE.LineDashedMaterial({ vertexColors: true, dashSize: 0.012, gapSize: 0.01, transparent: opacity < 1, opacity })
          : new THREE.LineBasicMaterial({ vertexColors: true, transparent: opacity < 1, opacity }),
      );
      const line = new THREE.Line(geometry, material);
      if (dashed) line.computeLineDistances();
      group.add(line);
    }
    return lines;
  };

  // The display's surface: each face of the cube as a grid, translucent, so the colours inside show.
  const surface = (solid: Solid) => {
    const light = solidLight(solid);
    const points: number[] = [];
    const colours: number[] = [];
    const index: number[] = [];
    for (let axis = 0; axis < 3; axis++)
      for (const side of [0, 1]) {
        const base = points.length / 3;
        for (let i = 0; i <= FACE_STEPS; i++)
          for (let j = 0; j <= FACE_STEPS; j++) {
            const rgb = [0, 0, 0] as Vec3;
            rgb[axis] = side;
            rgb[(axis + 1) % 3] = i / FACE_STEPS;
            rgb[(axis + 2) % 3] = j / FACE_STEPS;
            const xyz = light(rgb);
            points.push(...place(xyz));
            colours.push(...colour(xyz));
          }
        const row = FACE_STEPS + 1;
        for (let i = 0; i < FACE_STEPS; i++)
          for (let j = 0; j < FACE_STEPS; j++) {
            const a = base + i * row + j;
            index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
          }
      }
    const geometry = keep(new THREE.BufferGeometry());
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
    geometry.setIndex(index);
    const material = keep(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
    group.add(new THREE.Mesh(geometry, material));
  };

  const lines: Line[] = [];
  // Your display's solid: its role beside the one the same, else one of its own; the output's primaries last.
  const yours = boundsOf(screen.encoding);
  for (const { roles, of } of yours === null
    ? value.solids
    : joined(
        value.solids,
        "your display",
        (solid) => sameBounds(solid, yours),
        () => yours,
      )) {
    const main = roles.includes("output");
    const dashed = !main && roles.every((role) => role === "your display");
    if (main) surface(of);
    lines.push({
      name: labelOf(roles, solidName(of)),
      what: `its colour gamut, black to ${of.scene ? "its diffuse white" : "its medium's white"}`,
      lines: edges(of, dashed, main ? 1 : dashed ? 0.9 : 0.7),
    });
  }
  if (value.container !== null) {
    lines.push({
      name: `output primaries (${primariesName(value.container.primaries)}, up to ${value.container.ceiling} cd/m²)`,
      what: "what its numbers can reach, not what its medium shows",
      lines: edges(value.container, false, 0.7),
    });
  }

  // The neutral axis, black to the output's peak white.
  const main = value.solids.find(({ roles }) => roles.includes("output"))?.of;
  if (main) {
    const light = solidLight(main);
    const along: Vec3[] = [];
    const colours: number[] = [];
    for (let s = 0; s <= EDGE_STEPS; s++) {
      const xyz = light([s / EDGE_STEPS, s / EDGE_STEPS, s / EDGE_STEPS]);
      along.push(place(xyz));
      colours.push(...colour(xyz));
    }
    lines.push({ name: "greys", what: "black to the output's peak white", lines: [along] });
    const geometry = keep(new THREE.BufferGeometry());
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(along.flat(), 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
    group.add(new THREE.Line(geometry, keep(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6 }))));
  }

  const dots = value.marks.map((mark) => place(mark.xyz));
  dots.forEach(grow);
  const centre = box.getCenter(new THREE.Vector3());
  const radius = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 1e-3);

  // The colours: spheres of their own light; one that moved noticeably ringed in ink.
  // Ink: a dark grey, 6% of the output's white (drawn at 6% of your display's).
  const { seenAt, adoptedLuminance } = figuresOf(value.output);
  const ink = colour(xyToXYZ(seenAt, 0.06 * adoptedLuminance));
  const size = radius * (compact ? 0.045 : value.marks.length > 32 ? 0.022 : 0.032);
  const sphere = keep(new THREE.SphereGeometry(size, 14, 10));
  const ring = keep(new THREE.SphereGeometry(size * 1.45, 10, 6));
  const ringMaterial = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(...(ink as Vec3)), wireframe: true }));
  for (const [i, mark] of value.marks.entries()) {
    const material = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(...(colour(mark.xyz) as Vec3)) }));
    const dot = new THREE.Mesh(sphere, material);
    dot.position.set(...dots[i]);
    group.add(dot);
    if (isNoticeable(mark.moved)) {
      const around = new THREE.Mesh(ring, ringMaterial);
      around.position.set(...dots[i]);
      group.add(around);
    }
  }

  return {
    group,
    centre: [centre.x, centre.y, centre.z],
    radius,
    lines,
    dots,
    size,
    dispose: () => disposables.forEach((thing) => thing.dispose()),
  };
};

// ─────────────────────────────────────────────────────────────── how it is looked at

/** Where a volume is looked at from, and what at: each from its centre, in its radii, so volumes of
 * different sizes looked at alike are each as large in their place. */
type Look = { from: Vec3; at: Vec3 };
/** From the front, a little to the right and above. */
const FRONT: Vec3 = [0.9, 0.55, 1.6];
const START: Look = { from: FRONT.map((v) => (v * 3.4) / Math.hypot(...FRONT)) as Vec3, at: [0, 0, 0] };

/** One for every volume in a space, on the page: turned in one view, all turn, so they compare. */
const looks = new Map<string, { look: Look; followers: Set<() => void>; telling: boolean }>();
const lookIn = (space: string) => {
  let shared = looks.get(space);
  if (shared === undefined) looks.set(space, (shared = { look: START, followers: new Set(), telling: false }));
  return shared;
};
/** Changes it; its followers hear of it once a frame. */
const setLook = (space: string, look: Look) => {
  const shared = lookIn(space);
  shared.look = look;
  if (shared.telling) return;
  shared.telling = true;
  requestAnimationFrame(() => {
    shared.telling = false;
    shared.followers.forEach((follow) => follow());
  });
};

// ─────────────────────────────────────────────────────────────── the diagram

const SIZE = { w: 280, h: 280 };

/** Where a place of the model is drawn, as it is looked at (SVG units), and how many of them its unit is
 * there; null behind the eye. */
type OnBox = (p: Vec3) => { at: Xy; unit: number } | null;

const VolumeDiagram: Drawing<VolumeView> = ({ value, screen, scale, compact = false }) => {
  const hdr = HDR_CANVASES;
  const [lib, setLib] = useState<Lib | null>(null);
  const [noGl, setNoGl] = useState(false);
  const [onBox, setOnBox] = useState<OnBox | null>(null);
  useEffect(() => {
    let live = true;
    loadThree().then((loaded) => live && setLib(loaded));
    return () => {
      live = false;
    };
  }, []);

  const box = useRef<HTMLSpanElement>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  /** Where the right button went down: let go there, it was a click, else a drag that moved the model. */
  const pressed = useRef<[x: number, y: number] | null>(null);
  const fitted = useWidth(box);
  const at = scale ?? fitted / SIZE.w;
  const pixels = at * DPR();
  const [w, h] = [Math.round(SIZE.w * pixels), Math.round(SIZE.h * pixels)];

  const built = useMemo(() => (lib === null ? null : build(lib, value, screen, hdr, compact)), [lib, value, screen, hdr, compact]);
  useEffect(() => () => built?.dispose(), [built]);

  useLayoutEffect(() => {
    const canvas = ref.current;
    if (lib === null || built === null || canvas === null || w === 0 || h === 0) return;
    const { THREE, OrbitControls } = lib;
    const renderer = rendererOf(lib);
    if (renderer === null) {
      setNoGl(true);
      return;
    }
    const scene = new THREE.Scene();
    scene.add(built.group);
    const { radius } = built;
    const view = new THREE.PerspectiveCamera(30, w / h, radius * 0.01, radius * 20);
    const controls = new OrbitControls(view, box.current!);
    // In the table, scrolling scrolls the page; turning still works.
    controls.enableZoom = !compact;
    const centre = new THREE.Vector3(...built.centre);
    const inRadii = (p: Three.Vector3) => p.clone().sub(centre).divideScalar(radius).toArray() as Vec3;
    const shared = lookIn(value.space);
    const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, samples: 4 });
    const pixelsOut = new Float32Array(w * h * 4);
    const context = contextOf(canvas, hdr);
    const image = imageFor(w, h, hdr);
    const data = image.data as unknown as { [i: number]: number };
    /** Where nothing can be drawn, as covered as it is there, the hatching over it: made once it is needed. */
    let missing: { on: CanvasRenderingContext2D; mask: ImageData } | null = null;
    const render = () => {
      view.position
        .set(...shared.look.from)
        .multiplyScalar(radius)
        .add(centre);
      controls.target
        .set(...shared.look.at)
        .multiplyScalar(radius)
        .add(centre);
      view.lookAt(controls.target);
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, view);
      renderer.setRenderTarget(null);
      renderer.readRenderTargetPixels(target, 0, 0, w, h, pixelsOut);
      // Upside down (GL's rows go up), colours over their coverage (blending left them multiplied).
      let undrawn = false;
      missing?.mask.data.fill(0);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const from = ((h - 1 - y) * w + x) * 4;
          const to = (y * w + x) * 4;
          const alpha = pixelsOut[from + 3];
          // Nearer UNDRAWN than any colour (0 to 1; a triangle's edge may take one a little past its corners').
          if (alpha > 1e-4 && pixelsOut[from] / alpha < -0.5) {
            if (missing === null) {
              const made = document.createElement("canvas");
              [made.width, made.height] = [w, h];
              missing = { on: made.getContext("2d")!, mask: new ImageData(w, h) };
            }
            undrawn = true;
            missing.mask.data[to + 3] = Math.round(255 * Math.min(1, alpha));
            data[to + 3] = 0;
            continue;
          }
          for (let k = 0; k < 3; k++) {
            const c = alpha > 1e-4 ? Math.min(1, Math.max(0, pixelsOut[from + k] / alpha)) : 0;
            data[to + k] = hdr ? c : Math.round(255 * c);
          }
          data[to + 3] = hdr ? Math.min(1, alpha) : Math.round(255 * Math.min(1, alpha));
        }
      context.putImageData(image, 0, 0);
      if (undrawn && missing !== null) {
        const { on, mask } = missing;
        on.putImageData(mask, 0, 0);
        on.globalCompositeOperation = "source-in";
        on.fillStyle = hatchIn(on, canvas);
        on.fillRect(0, 0, w, h);
        on.globalCompositeOperation = "source-over";
        context.drawImage(on.canvas, 0, 0);
      }
      // The legend finds what is hovered where it is drawn now.
      const seen = new THREE.Matrix4().multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse);
      const up = view.projectionMatrix.elements[5];
      const place: OnBox = (p) => {
        const { x, y, z, w: depth } = new THREE.Vector4(...p, 1).applyMatrix4(seen);
        return depth <= 0 || z < -depth ? null : { at: [((x / depth + 1) / 2) * SIZE.w, ((1 - y / depth) / 2) * SIZE.h], unit: ((up / depth) * SIZE.h) / 2 };
      };
      setOnBox(() => place);
    };
    render();
    // Turned here or in another view; out of sight, it is drawn once it is seen.
    const turned = () => setLook(value.space, { from: inRadii(view.position), at: inRadii(controls.target) });
    controls.addEventListener("change", turned);
    let [seen, late] = [true, false];
    const follow = () => (seen ? render() : (late = true));
    shared.followers.add(follow);
    const sight = new IntersectionObserver((entries) => {
      seen = entries[entries.length - 1].isIntersecting;
      if (!seen || !late) return;
      late = false;
      render();
    });
    sight.observe(box.current!);
    return () => {
      sight.disconnect();
      shared.followers.delete(follow);
      controls.removeEventListener("change", turned);
      controls.dispose();
      target.dispose();
      scene.remove(built.group);
    };
  }, [lib, built, w, h, hdr, value.space, compact]);

  const space = spaceOf(value.space);
  const items = (): Item[] => {
    if (built === null || onBox === null) return [];
    return [
      ...built.dots.flatMap((p, i) => {
        const drawn = onBox(p);
        // As it is placed: across, up, across (spaces.ts).
        const where = [p[1], p[0], -p[2]].map((v, k) => `${space.axes[k]} ${fmt(v, 3)}`).join(", ");
        return drawn === null ? [] : [markItem(i, value.marks[i], where, drawn.at, built.size * drawn.unit)];
      }),
      ...built.lines.map(({ name, what, lines }) => ({
        name,
        what,
        shape: {
          lines: lines.map((line) => line.map((p) => onBox(p)?.at).filter((at) => at !== undefined)).filter((line) => line.length > 1),
        },
      })),
    ];
  };
  return (
    <span
      ref={box}
      className={`${FRAME} cursor-grab select-none active:cursor-grabbing`}
      // A drag turns the model: it must not start a text selection (which the next drag would carry off instead).
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => void (pressed.current = e.button === 2 ? [e.clientX, e.clientY] : null)}
      onPointerUp={(e) => {
        const from = pressed.current;
        pressed.current = null;
        if (e.button === 2 && from !== null && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 4) setLook(value.space, START);
      }}
      style={scale === undefined ? { width: "100%", aspectRatio: `${SIZE.w} / ${SIZE.h}` } : { width: SIZE.w * scale, height: SIZE.h * scale }}
    >
      {/* A canvas keeps its first context: HDR and SDR each get their own. */}
      <canvas key={hdr ? "hdr" : "sdr"} ref={ref} width={w} height={h} />
      <svg viewBox={`0 0 ${SIZE.w} ${SIZE.h}`} width="100%" height="100%" role="img" aria-label={`The colours in ${space.short}, in three dimensions`}>
        <desc>
          {`The colours in ${space.short} (${space.axes[0]} up), brightness too, in the view's output. Solids: the colour gamut of each encoding the view is in, black to its medium's white (a scene's to its diffuse white), the output's shaded, your display's (${screen.name}) dashed where it is none of the others'; the output's primaries where they differ from its gamut. A colour outside a solid can't be shown by it as it is; ringed: noticeably moved by gamut mapping or the output's values. All drawn as your display can show it. Drag to turn, scroll to zoom, right-drag to move, right-click to reset: every view's with it.`}
        </desc>
        {noGl && (
          <text x={SIZE.w / 2} y={SIZE.h / 2} className="text-[10px]" textAnchor="middle">
            {`${space.short} in 3D needs WebGL, which this browser has off`}
          </text>
        )}
      </svg>
      <Legend width={SIZE.w} height={SIZE.h} items={items} cut />
    </span>
  );
};

export default VolumeDiagram;
