# paint-ciede2000-lrv-math

Zero-dependency JavaScript reference implementation of:

- **ISO/CIE 11664-6 CIEDE2000 (`ΔE₀₀`)** perceptual color difference — verified against all **34/34 Sharma, Wu & Dalal (2005)** benchmark pairs (`max error ≤ 0.0001`).
- **Linear-light sRGB → CIE `Y` LRV (`0–100`)**, **D65 CIELAB** round-trip conversion, and **chroma/hue-angle undertone classification**.
- **Non-inverting linear-light room relighting** (`Standard`, `North`, `South`, `2700K`, `4000K`, `6500K`) with soft-shoulder highlight roll-off (`knee = 0.82`, `limit = 0.985`) — avoiding the dark-wall / clipped-white artifacts caused by naive CSS `mix-blend-mode: multiply`.

Used in production on **[PaintColorIndex](https://paintcolorindex.com/)** for cross-brand paint matching ([6-brand CIEDE2000 matcher](https://paintcolorindex.com/match/)) and daylight vs. 2700K room previews ([color science methodology](https://paintcolorindex.com/methodology/)).

## Quick Usage

```js
import { lab, delta, lrv, grade, bias } from "./src/science.mjs";

const a = lab("#D1CBC1"); // Warm greige
const b = lab("#CCC9C0"); // Cooler gray-greige

console.log({
  deltaE00: Number(delta(a, b).toFixed(2)),
  matchGrade: grade(delta(a, b)),
  lrvA: Number(lrv("#D1CBC1").toFixed(1)),
  undertoneA: bias(a),
});
```

## Verify Locally

```bash
npm test
```

Runs Node's built-in `node:test` runner against all 34 Sharma (2005) reference pairs, CIELAB D65 round-trip checks, shoulder tone-mapper monotonicity, and 2700K vs. Daylight room relighting assertions.

## License

MIT © 2026 David Shen
