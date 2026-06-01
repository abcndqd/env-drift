import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { runCli } from "../src/index.js";

test("runCli returns 1 when drift is found", async () => {
  const cwd = await mkdtemp(path.join(os.tmpdir(), "env-drift-"));
  await writeFile(path.join(cwd, ".env.example"), "PORT=\nAPI_KEY=\n", "utf8");
  await writeFile(path.join(cwd, ".env"), "PORT=3000\n", "utf8");
  const stdout = memoryStream();
  const stderr = memoryStream();

  const exitCode = await runCli([], { cwd, stdout, stderr });

  assert.equal(exitCode, 1);
  assert.match(stdout.text(), /API_KEY/);
  assert.equal(stderr.text(), "");
});

test("runCli prints json reports", async () => {
  const cwd = await mkdtemp(path.join(os.tmpdir(), "env-drift-"));
  await writeFile(path.join(cwd, ".env.example"), "PORT=\n", "utf8");
  await writeFile(path.join(cwd, ".env"), "PORT=3000\n", "utf8");
  const stdout = memoryStream();

  const exitCode = await runCli(["--json"], { cwd, stdout, stderr: memoryStream() });

  assert.equal(exitCode, 0);
  assert.equal(JSON.parse(stdout.text()).ok, true);
});

test("runCli initializes an example file from .env", async () => {
  const cwd = await mkdtemp(path.join(os.tmpdir(), "env-drift-"));
  await writeFile(path.join(cwd, ".env"), "PORT=3000\nAPI_KEY=secret\n", "utf8");

  const exitCode = await runCli(["--init"], {
    cwd,
    stdout: memoryStream(),
    stderr: memoryStream()
  });
  const example = await readFile(path.join(cwd, ".env.example"), "utf8");

  assert.equal(exitCode, 0);
  assert.match(example, /PORT=/);
  assert.match(example, /API_KEY=/);
  assert.doesNotMatch(example, /secret/);
});

function memoryStream() {
  const chunks = [];

  return {
    write(chunk) {
      chunks.push(String(chunk));
      return true;
    },
    text() {
      return chunks.join("");
    }
  };
}
