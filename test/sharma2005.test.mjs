import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lab, fromLab, delta, lrv, grade, bias } from "../src/science.mjs";
import { lights, shoulder, measure, illuminate, frame } from "../src/light.mjs";

test("CIEDE2000 matches all 34/34 Sharma, Wu & Dalal (2005) reference pairs within 0.0001", () => {
  const rows = readFileSync(new URL("../data/sharma-2005.txt", import.meta.url), "utf8")
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim().split(/\s+/).map(Number));

  assert.equal(rows.length, 34);
  let maxErr = 0;
  for (const row of rows) {
    assert.equal(row.length, 7);
    const a = row.slice(0, 3);
    const b = row.slice(3, 6);
    const expected = row[6];
    const actual = delta(a, b);
    const err = Math.abs(actual - expected);
    assert.ok(err <= 0.0001, `Expected ${expected}, got ${actual} (err=${err})`);
    assert.ok(Math.abs(actual - delta(b, a)) < 1e-10, "CIEDE2000 must be symmetric");
    maxErr = Math.max(maxErr, err);
  }
  console.log(`Sharma 2005 34/34 passed (max absolute error: ${maxErr.toExponential(3)})`);
});

test("sRGB <-> CIELAB D65 round-trip and LRV bounds", () => {
  const swatches = [
    ["#D1CBC1", 60.0], // Agreeable Gray range
    ["#CCC9C0", 58.0], // Repose Gray range
    ["#F0EFE9", 85.0], // Soft warm white
    ["#2C3A47", 4.0],  // Deep navy
  ];
  for (const [hex] of swatches) {
    assert.equal(fromLab(lab(hex)), hex);
    const v = lrv(hex);
    assert.ok(v >= 0 && v <= 100);
  }
  const agreeVsRepose = delta(lab("#D1CBC1"), lab("#CCC9C0"));
  assert.ok(agreeVsRepose > 1.0 && agreeVsRepose < 2.2);
  assert.equal(grade(agreeVsRepose), "Very close");
  assert.equal(bias(lab("#F0EFE9")).level, "Subtle undertone bias");
});

test("Linear-light shoulder tone-mapper prevents clipping and stays monotonic", () => {
  assert.equal(shoulder(0.5), 1);
  assert.equal(shoulder(0.82), 1);
  let prev = 0.82;
  for (const x of [0.9, 1.0, 1.3, 1.8, 3.0]) {
    const mapped = x * shoulder(x);
    assert.ok(mapped > prev && mapped < 0.985, `Expected monotonic <0.985 at ${x}, got ${mapped}`);
    prev = mapped;
  }
});

test("Non-inverting linear-light room relighting preserves bright whites and shifts 2700K warmer", () => {
  const n = 100;
  const base = new Uint8ClampedArray(n * 4);
  const mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    base[i * 4] = 180;
    base[i * 4 + 1] = 180;
    base[i * 4 + 2] = 180;
    base[i * 4 + 3] = 255;
    mask[i] = 255;
  }
  const measured = measure(base, [mask]);
  const stdField = illuminate(measured, "standard");
  const warmField = illuminate(measured, "2700k");
  const stdOut = frame(stdField, "#F3F2EC");
  const warmOut = frame(warmField, "#F3F2EC");

  // Under standard daylight white paint stays bright and near-neutral
  assert.ok(stdOut[0] > 220 && stdOut[1] > 220 && stdOut[2] > 215);
  // Under 2700K warm incandescent light red stays higher than blue
  assert.ok(warmOut[0] > warmOut[2] + 25, `Expected warm 2700K shift, got RGB(${warmOut[0]},${warmOut[1]},${warmOut[2]})`);
  assert.ok(Object.keys(lights).includes("2700k"));
});
