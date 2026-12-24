import { describe, expect, it } from "vitest";
import { compileFormula, declarationOf } from "../formulas/index.ts";
import { pipelineOf, TEST_LIBRARY } from "./test-displays.ts";
import { makeColour, spaceEncoding } from "./colour.ts";
import { curveAt, curveProblem, type Curve } from "./curve.ts";

const IDENTITY: Curve = [
  [0, 0],
  [1, 1],
];

describe("curves", () => {
  it("are straight through two points, and keep their ends outside 0–1", () => {
    for (const x of [0, 0.1, 0.5, 0.93, 1]) expect(curveAt(IDENTITY, x)).toBeCloseTo(x, 12);
    expect(
      curveAt(
        [
          [0, 0.2],
          [1, 0.8],
        ],
        -1,
      ),
    ).toBe(0.2);
    expect(
      curveAt(
        [
          [0, 0.2],
          [1, 0.8],
        ],
        2,
      ),
    ).toBe(0.8);
  });

  it("go through every point", () => {
    const curve: Curve = [
      [0, 0],
      [0.2, 0.5],
      [0.6, 0.55],
      [1, 1],
    ];
    for (const [x, y] of curve) expect(curveAt(curve, x)).toBeCloseTo(y, 12);
  });

  it("start from Fritsch and Carlson's three-point slopes: points on a parabola give it back, however spaced", () => {
    const parabola = (x: number) => (x + 1) ** 2 / 4;
    const curve: Curve = [0, 0.3, 1].map((x) => [x, parabola(x)]);
    for (let i = 0; i <= 100; i++) expect(curveAt(curve, i / 100)).toBeCloseTo(parabola(i / 100), 12);
  });

  it("never pass their neighbours: rising points give a rising curve, a flat span stays flat", () => {
    const rising: Curve[] = [
      [
        [0, 0],
        [0.1, 0.8],
        [0.15, 0.82],
        [1, 1],
      ],
      // The non-centred slope at x = 0 points down: Fritsch and Carlson make it zero.
      [
        [0, 0],
        [0.5, 0.05],
        [0.6, 1],
        [1, 1],
      ],
    ];
    for (const curve of rising) {
      let before = 0;
      for (let i = 0; i <= 1000; i++) {
        const y = curveAt(curve, i / 1000);
        expect(y).toBeGreaterThanOrEqual(before - 1e-12);
        expect(y).toBeLessThanOrEqual(1 + 1e-12);
        before = y;
      }
    }
    const flat: Curve = [
      [0, 0],
      [0.3, 0.5],
      [0.7, 0.5],
      [1, 1],
    ];
    for (let x = 0.3; x <= 0.7; x += 0.05) expect(curveAt(flat, x)).toBeCloseTo(0.5, 12);
  });

  it("say what's wrong with points that are none", () => {
    expect(curveProblem([[0, 0]])).toMatch(/two points/);
    expect(
      curveProblem([
        [0, 0],
        [0.5, 2],
        [1, 1],
      ]),
    ).toMatch(/from 0 to 1/);
    expect(
      curveProblem([
        [0.1, 0],
        [1, 1],
      ]),
    ).toMatch(/starts at x = 0/);
    expect(
      curveProblem([
        [0, 0],
        [0.6, 0.2],
        [0.4, 0.3],
        [1, 1],
      ]),
    ).toMatch(/rise/);
    expect(curveProblem(IDENTITY)).toBeNull();
  });
});

describe("curve parameters in formulas", () => {
  const formula = `{"params": {"ease": [[0, 0], [0.5, 0.9], [1, 1]]}}\n[l, c, h + ease(n / (N - 1)) * 100]`;

  it("are declared as points, and called as functions", () => {
    const decl = declarationOf(formula);
    expect(decl.params.filter((p) => p.name !== "N")).toEqual([
      {
        name: "ease",
        kind: "curve",
        default: [
          [0, 0],
          [0.5, 0.9],
          [1, 1],
        ],
        min: 0,
        max: 1,
        step: null,
        whole: false,
        note: null,
      },
    ]);
    const compiled = compileFormula(formula);
    const working = TEST_LIBRARY.encodings["oklch-scene"].encoding;
    const output = { encoding: spaceEncoding("srgb")!, choice: pipelineOf("sdr-oklch").output };
    const seed = makeColour(working, [0.7, 0.1, 0]);
    const run = (ease: unknown) => compiled.run({ seeds: [seed], params: { ease, N: 3 } as never, working, output }).map((c) => +c.coords[2].toFixed(6));
    expect(
      run([
        [0, 0],
        [0.5, 0.9],
        [1, 1],
      ]),
    ).toEqual([0, 90, 100]);
    expect(run(IDENTITY)).toEqual([0, 50, 100]);
    // A number kept from before the parameter became a curve: the declared curve.
    expect(run(1)).toEqual([0, 90, 100]);
  });

  it("refuse points that are no curve", () => {
    expect(() => declarationOf(`{"params": {"ease": [[0, 0]]}}\n[l, c, h]`)).toThrow(/the curve "ease": a curve is two points/);
  });

  it("space the Blend generator's steps", () => {
    const blend = TEST_LIBRARY.generators["two-seed-blend"];
    const decl = declarationOf(blend.formula);
    expect(decl.params.find((p) => p.name === "curve")).toMatchObject({ name: "curve", kind: "curve", default: IDENTITY });
  });
});
