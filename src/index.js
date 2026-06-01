import { access, readFile, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import path from "node:path";

const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

class UsageError extends Error {
  constructor(message) {
    super(message);
    this.name = "UsageError";
  }
}

export function parseEnv(source, options = {}) {
  const filename = options.filename ?? "<env>";
  const variables = new Map();
  const entries = [];
  const diagnostics = [];
  const lines = String(source).replace(/^\uFEFF/, "").split(/\r?\n/);

  lines.forEach((rawLine, index) => {
    const line = index === 0 ? rawLine.replace(/^\uFEFF/, "") : rawLine;
    const lineNumber = index + 1;
    const trimmed = line.trim();

    if (trimmed === "" || trimmed.startsWith("#")) {
      return;
    }

    const body = trimmed.startsWith("export ")
      ? trimmed.slice("export ".length).trimStart()
      : trimmed;
    const equalsIndex = body.indexOf("=");

    if (equalsIndex === -1) {
      diagnostics.push({
        type: "malformed",
        filename,
        line: lineNumber,
        message: "Expected KEY=value syntax."
      });
      return;
    }

    const key = body.slice(0, equalsIndex).trim();
    const rawValue = body.slice(equalsIndex + 1);

    if (!KEY_PATTERN.test(key)) {
      diagnostics.push({
        type: "malformed",
        filename,
        line: lineNumber,
        key,
        message: `Invalid environment variable name "${key}".`
      });
      return;
    }

    if (variables.has(key)) {
      diagnostics.push({
        type: "duplicate",
        filename,
        key,
        line: lineNumber,
        firstLine: variables.get(key).line,
        message: `Duplicate key "${key}".`
      });
    }

    const entry = {
      key,
      value: parseValue(rawValue),
      rawValue,
      line: lineNumber
    };

    variables.set(key, entry);
    entries.push(entry);
  });

  return { filename, variables, entries, diagnostics };
}

export function compareEnv(exampleResult, envResult, options = {}) {
  const allowExtra = options.allowExtra ?? false;
  const requireValues = options.requireValues ?? false;
  const missing = [];
  const extra = [];
  const blank = [];
  const diagnostics = [
    ...exampleResult.diagnostics,
    ...envResult.diagnostics
  ];

  for (const [key, exampleEntry] of exampleResult.variables) {
    const envEntry = envResult.variables.get(key);

    if (!envEntry) {
      missing.push({
        key,
        exampleLine: exampleEntry.line
      });
      continue;
    }

    if (requireValues && envEntry.value === "") {
      blank.push({
        key,
        envLine: envEntry.line
      });
    }
  }

  if (!allowExtra) {
    for (const [key, envEntry] of envResult.variables) {
      if (!exampleResult.variables.has(key)) {
        extra.push({
          key,
          envLine: envEntry.line
        });
      }
    }
  }

  const ok = missing.length === 0
    && extra.length === 0
    && blank.length === 0
    && diagnostics.length === 0;

  return {
    ok,
    missing,
    extra,
    blank,
    diagnostics,
    allowExtra,
    requireValues,
    exampleFile: exampleResult.filename,
    envFile: envResult.filename
  };
}

export function formatReport(report) {
  if (report.ok) {
    return [
      "OK env files are in sync.",
      `Checked ${report.exampleFile} -> ${report.envFile}.`
    ].join("\n");
  }

  const issueCount = report.missing.length
    + report.extra.length
    + report.blank.length
    + report.diagnostics.length;
  const lines = [`env-drift found ${issueCount} issue${issueCount === 1 ? "" : "s"}.`];

  if (report.missing.length > 0) {
    lines.push("", `Missing in ${report.envFile}:`);
    for (const item of report.missing) {
      lines.push(`  - ${item.key} (declared in ${report.exampleFile}:${item.exampleLine})`);
    }
  }

  if (report.extra.length > 0) {
    lines.push("", `Extra in ${report.envFile}:`);
    for (const item of report.extra) {
      lines.push(`  - ${item.key} (${report.envFile}:${item.envLine})`);
    }
  }

  if (report.blank.length > 0) {
    lines.push("", `Blank values in ${report.envFile}:`);
    for (const item of report.blank) {
      lines.push(`  - ${item.key} (${report.envFile}:${item.envLine})`);
    }
  }

  if (report.diagnostics.length > 0) {
    lines.push("", "Syntax problems:");
    for (const item of report.diagnostics) {
      const location = `${item.filename}:${item.line}`;
      const suffix = item.type === "duplicate" && item.firstLine
        ? ` First declared at line ${item.firstLine}.`
        : "";
      lines.push(`  - ${location} ${item.message}${suffix}`);
    }
  }

  return lines.join("\n");
}

export async function runCli(argv = [], io = {}) {
  const cwd = io.cwd ?? process.cwd();
  const stdout = io.stdout ?? process.stdout;
  const stderr = io.stderr ?? process.stderr;

  let options;
  try {
    options = parseCliArgs(argv);
  } catch (error) {
    stderr.write(`${error.message}\n\n${helpText()}\n`);
    return 2;
  }

  if (options.help) {
    stdout.write(`${helpText()}\n`);
    return 0;
  }

  if (options.version) {
    stdout.write("0.1.0\n");
    return 0;
  }

  const envPath = path.resolve(cwd, options.envPath);
  const examplePath = path.resolve(cwd, options.examplePath);

  try {
    if (options.init) {
      const createdPath = await createExampleFromEnv({
        envPath,
        examplePath,
        force: options.force
      });
      stdout.write(`Created ${path.relative(cwd, createdPath) || createdPath}\n`);
      return 0;
    }

    const [envSource, exampleSource] = await Promise.all([
      readFile(envPath, "utf8"),
      readFile(examplePath, "utf8")
    ]);

    const envResult = parseEnv(envSource, {
      filename: path.relative(cwd, envPath) || envPath
    });
    const exampleResult = parseEnv(exampleSource, {
      filename: path.relative(cwd, examplePath) || examplePath
    });
    const report = compareEnv(exampleResult, envResult, {
      allowExtra: options.allowExtra,
      requireValues: options.requireValues
    });

    if (options.json) {
      stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    } else {
      stdout.write(`${formatReport(report)}\n`);
    }

    return report.ok ? 0 : 1;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    stderr.write(`env-drift: ${message}\n`);
    return 2;
  }
}

async function createExampleFromEnv(options) {
  const envSource = await readFile(options.envPath, "utf8");

  if (!options.force && await exists(options.examplePath)) {
    throw new Error(`${options.examplePath} already exists. Use --force to overwrite it.`);
  }

  const parsed = parseEnv(envSource, { filename: options.envPath });
  if (parsed.diagnostics.length > 0) {
    const first = parsed.diagnostics[0];
    throw new Error(`Cannot initialize from invalid env file: ${first.filename}:${first.line} ${first.message}`);
  }

  const content = [
    "# Generated by env-drift. Fill in descriptions or safe example defaults.",
    ...parsed.entries.map((entry) => `${entry.key}=`)
  ].join("\n");

  await writeFile(options.examplePath, `${content}\n`, "utf8");
  return options.examplePath;
}

async function exists(filePath) {
  try {
    await access(filePath, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function parseValue(rawValue) {
  const trimmedStart = rawValue.trimStart();

  if (trimmedStart === "") {
    return "";
  }

  if (trimmedStart.startsWith("'")) {
    return readQuotedValue(trimmedStart, "'");
  }

  if (trimmedStart.startsWith("\"")) {
    return readQuotedValue(trimmedStart, "\"");
  }

  return stripInlineComment(trimmedStart).trimEnd();
}

function readQuotedValue(value, quote) {
  let result = "";
  let escaped = false;

  for (let index = 1; index < value.length; index += 1) {
    const char = value[index];

    if (escaped) {
      result += quote === "\"" ? decodeEscape(char) : char;
      escaped = false;
      continue;
    }

    if (char === "\\" && quote === "\"") {
      escaped = true;
      continue;
    }

    if (char === quote) {
      return result;
    }

    result += char;
  }

  return result;
}

function decodeEscape(char) {
  switch (char) {
    case "n":
      return "\n";
    case "r":
      return "\r";
    case "t":
      return "\t";
    default:
      return char;
  }
}

function stripInlineComment(value) {
  for (let index = 0; index < value.length; index += 1) {
    if (value[index] === "#" && index > 0 && /\s/.test(value[index - 1])) {
      return value.slice(0, index);
    }
  }

  return value;
}

function parseCliArgs(argv) {
  const options = {
    envPath: ".env",
    examplePath: ".env.example",
    allowExtra: false,
    requireValues: false,
    json: false,
    init: false,
    force: false,
    help: false,
    version: false
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else if (arg === "--version" || arg === "-v") {
      options.version = true;
    } else if (arg === "--env" || arg === "-e") {
      options.envPath = readOptionValue(argv, index, arg);
      index += 1;
    } else if (arg.startsWith("--env=")) {
      options.envPath = arg.slice("--env=".length);
    } else if (arg === "--example" || arg === "-x") {
      options.examplePath = readOptionValue(argv, index, arg);
      index += 1;
    } else if (arg.startsWith("--example=")) {
      options.examplePath = arg.slice("--example=".length);
    } else if (arg === "--allow-extra") {
      options.allowExtra = true;
    } else if (arg === "--require-values") {
      options.requireValues = true;
    } else if (arg === "--json") {
      options.json = true;
    } else if (arg === "--init") {
      options.init = true;
    } else if (arg === "--force") {
      options.force = true;
    } else {
      throw new UsageError(`Unknown option: ${arg}`);
    }
  }

  return options;
}

function readOptionValue(argv, index, name) {
  const value = argv[index + 1];
  if (!value || value.startsWith("-")) {
    throw new UsageError(`Missing value for ${name}`);
  }

  return value;
}

function helpText() {
  return [
    "env-drift checks that .env contains the keys declared in .env.example.",
    "",
    "Usage:",
    "  env-drift [options]",
    "",
    "Options:",
    "  -e, --env <path>       Path to the real env file. Default: .env",
    "  -x, --example <path>   Path to the example file. Default: .env.example",
    "      --allow-extra      Do not fail when .env has keys missing from the example",
    "      --require-values   Fail when a declared key has an empty value in .env",
    "      --json             Print a machine-readable report",
    "      --init             Create .env.example from .env",
    "      --force            Allow --init to overwrite the example file",
    "  -v, --version          Print the version",
    "  -h, --help             Show this help",
    "",
    "Exit codes:",
    "  0  files are in sync",
    "  1  drift or syntax problems were found",
    "  2  usage or file-system error"
  ].join("\n");
}
