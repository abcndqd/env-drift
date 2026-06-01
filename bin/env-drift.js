#!/usr/bin/env node

import { runCli } from "../src/index.js";

try {
  const exitCode = await runCli(process.argv.slice(2), {
    cwd: process.cwd(),
    stdout: process.stdout,
    stderr: process.stderr
  });

  process.exitCode = exitCode;
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`env-drift: ${message}\n`);
  process.exitCode = 2;
}
