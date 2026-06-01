import assert from "node:assert/strict";
import test from "node:test";
import { compareEnv, formatReport, parseEnv } from "../src/index.js";

test("compareEnv accepts matching keys", () => {
  const example = parseEnv("PORT=\nAPI_KEY=\n", { filename: ".env.example" });
  const env = parseEnv("PORT=3000\nAPI_KEY=secret\n", { filename: ".env" });
  const report = compareEnv(example, env, { requireValues: true });

  assert.equal(report.ok, true);
  assert.match(formatReport(report), /OK env files are in sync/);
});

test("compareEnv reports missing, extra, and blank values", () => {
  const example = parseEnv("PORT=\nAPI_KEY=\n", { filename: ".env.example" });
  const env = parseEnv("PORT=\nDEBUG=true\n", { filename: ".env" });
  const report = compareEnv(example, env, { requireValues: true });

  assert.equal(report.ok, false);
  assert.deepEqual(report.missing.map((item) => item.key), ["API_KEY"]);
  assert.deepEqual(report.extra.map((item) => item.key), ["DEBUG"]);
  assert.deepEqual(report.blank.map((item) => item.key), ["PORT"]);
  assert.match(formatReport(report), /Missing in \.env/);
});

test("compareEnv can allow extra env keys", () => {
  const example = parseEnv("PORT=\n", { filename: ".env.example" });
  const env = parseEnv("PORT=3000\nLOCAL_ONLY=true\n", { filename: ".env" });
  const report = compareEnv(example, env, { allowExtra: true });

  assert.equal(report.ok, true);
  assert.deepEqual(report.extra, []);
});
