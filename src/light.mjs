import { linear, encoded, linRGB, yOf } from "./science.mjs";
const scale = (rgb, k) => rgb.map((c) => c * k);
export const lights = {
  standard: {
    label: "Standard",
    wall: [1, 1, 1],
    room: [1, 1, 1],
    light: [1, 1, 1],
    contrast: 1,
  },
  north: {
    label: "North",
    wall: scale([0.89, 0.95, 1.06], 0.93),
    room: scale([0.92, 0.96, 1.04], 0.95),
    light: [0.9, 0.96, 1.07],
    contrast: 0.92,
  },
  south: {
    label: "South",
    wall: scale([1.05, 0.99, 0.89], 1.04),
    room: scale([1.04, 0.99, 0.91], 1.02),
    light: [1.07, 1, 0.88],
    contrast: 1.08,
  },
  "2700k": {
    label: "2700K",
    wall: scale([1.1, 0.94, 0.74], 0.92),
    room: scale([1.08, 0.95, 0.78], 0.93),
    light: [1.12, 0.95, 0.76],
    contrast: 0.96,
  },
  "4000k": {
    label: "4000K",
    wall: scale([0.99, 1, 0.98], 0.98),
    room: scale([0.99, 1, 0.99], 0.98),
    light: [1, 1, 0.99],
    contrast: 0.98,
  },
  "6500k": {
    label: "6500K",
    wall: [0.93, 0.98, 1.07],
    room: [0.94, 0.98, 1.05],
    light: [0.94, 0.98, 1.08],
    contrast: 1.02,
  },
};
export const transfer = Float32Array.from({ length: 256 }, (_, i) =>
  linear(i / 255),
);
export function shoulder(max, knee = 0.82, limit = 0.985) {
  if (max <= knee) return 1;
  const span = limit - knee,
    x = max - knee;
  return (knee + (span * x) / (x + span)) / max;
}
export function measure(base, masks) {
  const y = new Float32Array(base.length / 4);
  for (let i = 0, j = 0; i < y.length; i++, j += 4)
    y[i] = yOf(transfer[base[j]], transfer[base[j + 1]], transfer[base[j + 2]]);
  const refs = masks.map((mask) => {
    const vs = y.filter((_, i) => mask[i] > 0.9 * 255).sort();
    if (vs.length <= 50) throw Error("Empty paint region");
    const q = 0.52 * (vs.length - 1),
      lo = Math.floor(q);
    return vs[lo] + (vs[lo + 1] - vs[lo]) * (q - lo);
  });
  return { base, masks, y, refs };
}
export function illuminate(measured, key) {
  const { refs, y } = measured,
    preset = lights[key],
    coeff = new Float32Array(y.length * 4);
  for (let z = 0; z < refs.length; z++) {
    const ref = refs[z] + 1e-5;
    for (let i = 0, j = z * 2; i < y.length; i++, j += 4) {
      if (!measured.masks[z][i]) continue;
      const s = Math.min(2.2, Math.max(0.05, y[i] / ref));
      coeff[j] = Math.pow(s, 0.85 * preset.contrast);
      coeff[j + 1] = Math.min(0.016, Math.max(0, (s - 1.12) * 0.045));
    }
  }
  return { ...measured, coeff, preset, key };
}
/** @param {string|null} [secondary] */
export function frame(field, primary, secondary = null) {
  const { base, masks, preset, coeff, key } = field,
    out = new Uint8ClampedArray(base.length);
  const { wall, room, light } = preset,
    colors = [primary && linRGB(primary), secondary && linRGB(secondary)];
  for (let j = 0, i = 0; j < base.length; j += 4, i++) {
    let r = transfer[base[j]],
      g = transfer[base[j + 1]],
      b = transfer[base[j + 2]];
    if (key !== "standard") {
      r *= room[0];
      g *= room[1];
      b *= room[2];
      const k = shoulder(Math.max(r, g, b), 0.86, 0.992);
      r *= k;
      g *= k;
      b *= k;
    } else if (!masks[0][i] && !masks[1]?.[i]) {
      out[j] = base[j];
      out[j + 1] = base[j + 1];
      out[j + 2] = base[j + 2];
      out[j + 3] = 255;
      continue;
    }
    for (let z = 0; z < masks.length; z++) {
      const a = masks[z][i] / 255,
        c = colors[z];
      if (!a || !c) continue;
      const s = coeff[j + 2 * z],
        h = coeff[j + 2 * z + 1];
      const pr = (c[0] * s + 0.004) * wall[0] + h * light[0],
        pg = (c[1] * s + 0.004) * wall[1] + h * light[1],
        pb = (c[2] * s + 0.004) * wall[2] + h * light[2];
      const amt = a * shoulder(Math.max(pr, pg, pb));
      r = r * (1 - a) + amt * pr;
      g = g * (1 - a) + amt * pg;
      b = b * (1 - a) + amt * pb;
    }
    out[j] = Math.round(255 * encoded(r));
    out[j + 1] = Math.round(255 * encoded(g));
    out[j + 2] = Math.round(255 * encoded(b));
    out[j + 3] = 255;
  }
  return out;
}
