# Contributing

Thanks for considering a contribution to `env-drift`.

## Local setup

```bash
npm install
npm test
```

This project intentionally avoids runtime dependencies. Please keep new dependencies out of the core package unless they solve a clear maintenance or correctness problem.

## Pull requests

- Add or update tests for behavior changes.
- Keep CLI output stable and readable.
- Update `README.md` when adding user-facing options.
- Prefer small, focused pull requests.

## Release checklist

1. Run `npm test`.
2. Update the version in `package.json`.
3. Update `CHANGELOG.md`.
4. Create a GitHub release tag.
