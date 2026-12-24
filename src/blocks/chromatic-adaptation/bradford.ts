import { defineOperator } from "../define.ts";

export default defineOperator({
  id: "bradford",
  order: 10,
  name: { standard: "linear Bradford", ocio: "Bradford", resolve: "Bradford" },
  short: "Bradford",
  definition: "Von Kries scaling of the Bradford cone responses, as ICC.1 recommends: the white goes to the white, every colour with it.",
  performs: ["chromaticAdaptation"],
  exact: true,
  cones: [
    [0.8951, 0.2664, -0.1614],
    [-0.7502, 1.7135, 0.0367],
    [0.0389, -0.0685, 1.0296],
  ],
  cite: [{ source: "icc", at: "Annex E" }],
});
