export const brands = [
  "Sherwin-Williams",
  "Benjamin Moore",
  "Behr",
  "PPG",
  "Valspar",
  "Farrow & Ball",
];
export const linear = (x) =>
  x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
export const encoded = (x) =>
  x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
export const rgb = (hex) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const toHex = (bytes) =>
  "#" +
  Array.from(bytes, (x) =>
    Math.max(0, Math.min(255, Math.round(x)))
      .toString(16)
      .padStart(2, "0"),
  )
    .join("")
    .toUpperCase();
export const linRGB = (hex) => rgb(hex).map((x) => linear(x / 255));
export const yOf = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
export const lrv = (hex) => 100 * yOf(...linRGB(hex));
const f = (t) =>
  t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116;
const inv = (t) => (t > 6 / 29 ? t ** 3 : (27 / 24389) * (116 * t - 16));
export function lab(hex) {
  const [r, g, b] = linRGB(hex);
  const X = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const Y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const Z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
}
/** @param {number[]} channels */
export function fromLab([l, a, b]) {
  const fY = (l + 16) / 116,
    x = 0.95047 * inv(fY + a / 500),
    y = inv(fY),
    z = 1.08883 * inv(fY - b / 200);
  return toHex(
    [
      3.2404542 * x - 1.5371385 * y - 0.4985314 * z,
      -0.969266 * x + 1.8760108 * y + 0.041556 * z,
      0.0556434 * x - 0.2040259 * y + 1.0572252 * z,
    ].map((c) => 255 * encoded(c)),
  );
}
// ISO/CIE 11664-6, standard weighting. Hue differences wrap around zero.
const D = Math.PI / 180;
const ratio = (c) => Math.sqrt(c ** 7 / (c ** 7 + 6103515625));
const hue = (b, a) => (Math.atan2(b, a) / D + 360) % 360;
/** @param {number[]} first @param {number[]} second */
export function delta([l1, a1, b1], [l2, a2, b2]) {
  const g =
    1 +
    0.5 *
      (1 -
        ratio(
          (Math.sqrt(a1 * a1 + b1 * b1) + Math.sqrt(a2 * a2 + b2 * b2)) / 2,
        ));
  const u = a1 * g,
    v = a2 * g;
  const c1 = Math.sqrt(u * u + b1 * b1),
    c2 = Math.sqrt(v * v + b2 * b2),
    c = (c1 + c2) / 2;
  const h1 = hue(b1, u),
    h2 = hue(b2, v);
  let dh = h2 - h1,
    h = (h1 + h2) / 2;
  if (c1 * c2 === 0) {
    dh = 0;
    h = h1 + h2;
  } else if (Math.abs(dh) > 180 + 1e-12) {
    dh += dh > 0 ? -360 : 360;
    h += h < 180 ? 180 : -180;
  }
  const t =
    1 -
    0.17 * Math.cos((h - 30) * D) +
    0.24 * Math.cos(2 * h * D) +
    0.32 * Math.cos((3 * h + 6) * D) -
    0.2 * Math.cos((4 * h - 63) * D);
  const q = ((l1 + l2) / 2 - 50) ** 2;
  const dl = (l2 - l1) / (1 + (0.015 * q) / Math.sqrt(20 + q)),
    dc = (c2 - c1) / (1 + 0.045 * c);
  const dH =
    (2 * Math.sqrt(c1 * c2) * Math.sin((dh * D) / 2)) / (1 + 0.015 * c * t);
  const rt =
    -2 * ratio(c) * Math.sin(60 * D * Math.exp(-(((h - 275) / 25) ** 2)));
  return Math.sqrt(dl * dl + dc * dc + dH * dH + rt * dc * dH);
}
export function grade(d) {
  return d < 1
    ? "Extremely close"
    : d < 2
      ? "Very close"
      : d < 3.5
        ? "Close match"
        : d < 5
          ? "Similar"
          : "Alternative";
}
export function direction(src, dst) {
  const [l, a, b] = dst.lab.map((v, i) => v - src.lab[i]);
  const change =
    Math.abs(l) < 0.25
      ? "Similar depth"
      : (Math.abs(l) < 3 ? "Slightly " : "") + (l < 0 ? "darker" : "lighter");
  const tone =
    Math.max(Math.abs(a), Math.abs(b)) < 0.2
      ? "Similar tint"
      : Math.abs(b) >= Math.abs(a)
        ? b < 0
          ? "Less yellow"
          : "More yellow"
        : a < 0
          ? "Greener"
          : "Redder";
  const d =
    (dst.lrvOfficial ?? dst.lrvEstimated) -
    (src.lrvOfficial ?? src.lrvEstimated);
  return [
    change[0].toUpperCase() + change.slice(1),
    tone,
    "LRV " + (d >= 0 ? "+" : "") + d.toFixed(1),
  ].join(" · ");
}
/** @param {number[]} channels */
export function bias([, a, b]) {
  const c = Math.hypot(a, b),
    angle = hue(b, a);
  const tint = [
    "red",
    "red-yellow",
    "yellow",
    "yellow-green",
    "green",
    "blue-green",
    "blue",
    "violet",
  ][Math.round(angle / 45) % 8];
  return {
    chroma: c,
    level:
      c < 2
        ? "Near-neutral"
        : c < 5
          ? "Subtle undertone bias"
          : "Clear undertone",
    tone: c < 2 ? "Near-neutral" : (c < 5 ? "Subtle " : "") + tint,
  };
}
export function swatch(hex) {
  return {
    n: -1,
    id: hex,
    hex,
    lab: lab(hex),
    lrvEstimated: lrv(hex),
    lrvOfficial: null,
    brand: -1,
    code: hex,
    name: "Custom color",
    verificationStatus: "estimated",
    slug: "",
  };
}
