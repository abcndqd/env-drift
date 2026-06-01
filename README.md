# env-drift

Zero-dependency CLI to detect drift between `.env` and `.env.example` files.

`env-drift` helps teams keep local configuration honest: if a developer adds `STRIPE_SECRET_KEY` to `.env` but forgets to document it in `.env.example`, CI can catch the drift before the next person loses time.

## Features

- Checks missing keys, extra keys, duplicate keys, and malformed dotenv lines.
- Optional `--require-values` mode for local smoke checks.
- Optional `--json` output for CI annotations or custom dashboards.
- `--init` can generate a safe `.env.example` from an existing `.env` without copying secrets.
- No runtime dependencies.

## Install

```bash
npm install --save-dev env-drift
```

You can also run it directly in this repository:

```bash
npm test
npm run smoke
```

## Usage

```bash
env-drift
env-drift --env .env.local --example .env.example
env-drift --require-values
env-drift --allow-extra
env-drift --json
env-drift --init
```

Default behavior compares `.env.example` against `.env`:

- Keys in `.env.example` must exist in `.env`.
- Keys in `.env` must also be documented in `.env.example`.
- Empty values are allowed unless `--require-values` is passed.

## GitHub Actions

```yaml
name: env-drift

on:
  pull_request:
  push:
    branches: [main]

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci
      - run: npx env-drift --env .env.ci --example .env.example
```

Point `--env` at a checked-in CI-safe file such as `.env.ci`, `.env.test`, or a generated placeholder file. Do not commit production secrets.

## Library API

```js
import { compareEnv, formatReport, parseEnv } from "env-drift";

const example = parseEnv("PORT=\nAPI_KEY=\n", { filename: ".env.example" });
const env = parseEnv("PORT=3000\n", { filename: ".env" });
const report = compareEnv(example, env);

console.log(formatReport(report));
```

## Exit Codes

- `0`: files are in sync.
- `1`: drift or syntax problems were found.
- `2`: usage or file-system error.

## Development

```bash
npm test
node bin/env-drift.js --help
```

## Roadmap

- GitHub Actions annotation output.
- Config file support for monorepos.
- Optional alphabetical key ordering check.

## License

MIT
