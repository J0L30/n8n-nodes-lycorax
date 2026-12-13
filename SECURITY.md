# Security policy

Thank you for helping keep n8n-nodes-lycorax and its users safe.

## Supported versions

Security fixes go into the latest published version.

## Reporting a vulnerability

Please report it privately. Do not open a public issue.

1. **Preferred:** use GitHub's private reporting. Open the repository's **Security** tab and click **Report a vulnerability**.
2. **Or email** freejosephe@gmail.com with the subject `Security: n8n-nodes-lycorax`.

Please include:

- what you found, and its possible impact
- steps to reproduce (a minimal workflow export helps)
- the package version and your n8n version

Never include real API keys, passwords or personal data in a report. Remove them from workflow exports first.

## What to expect

- We aim to confirm we received your report within 3 working days.
- We aim to send a first assessment within 10 working days.
- After a fix ships, we credit you in the changelog, unless you prefer not to be named.

## Scope

In scope: this package's code, the credential's handling of API keys, and input validation.

The Lycorax APIs themselves (`*.j0l30.workers.dev`) can be reported through the same channels. Problems in RapidAPI, ApyHub or n8n go to those projects.

Please test only with your own keys and your own sites or domains, keep request volumes low, and do not access other people's data.

## Dependencies and open advisories

The published package has **no runtime dependencies**: `npm install n8n-nodes-lycorax` adds no third-party code. `n8n-workflow` is a peer dependency, supplied by your n8n install.

GitHub and `npm audit` still report advisories for this repository (last reviewed 2026-12-13). Every one is in the **development tooling** tree, all of it pulled in by n8n's official `@n8n/node-cli` (already the latest version, 1.5.5), or by the `n8n-workflow` peer that n8n itself supplies. None of this code ships in the package or runs inside your n8n:

| Package | Advisory | Why it is not fixed here |
| --- | --- | --- |
| `zod` 3.25.76 (high) | Memory exhaustion validating oversized collections, fixed in 4.6.6 | Pinned exactly by `n8n-workflow` and `@n8n/*` packages; the fix is the next major version (zod 4), which would break them. n8n must update it. |
| `stream-json` 1.9.1 (3 moderate) | Prototype pollution in `Assembler`, quadratic filters, JSONC re-scan; fixed in 3.6.0 | Pinned exactly by `@n8n/backend-common`; 3.x is ESM-only with a new layout, so `require("stream-json/Assembler")` there would break. |
| `uuid` 10.0.0 (moderate) | Missing bounds check in v3/v5/v6 with a `buf` argument, fixed in 11.1.1 | Required as `^10` by LangChain packages inside `@n8n/node-cli`. |
| `qs` 6.16.0 (moderate) | `stringify` with `arrayFormat: 'comma'` can throw, fixed in 6.16.1 | Pinned exactly by `@n8n/backend-network`. |
| `css-what` 7.0.0 (moderate) | Re-emits raw structural delimiters, fixed in 8.1.0 | Required as `^7` by `css-select` 6 in n8n's lint plugin. |
| `minimatch` 10.x (2 moderate) | `escape()` mismatch and globparts DoS, fixed in 11.0.8 | Required as `^10` by `@typescript-eslint`, `@oclif/core`, `ts-morph`. |
| `glob` 11.1.0 (moderate) | Absolute `ignore` pattern bypassed with `root`/`cwd`, fixed in 14.0.6 | Pinned via `rimraf` 6.0.1, which `@n8n/node-cli` pins exactly. |

Why no `overrides`: forcing patched versions with npm `overrides` does work for building (tested on 2026-12-13: every advisory except `zod` and `stream-json` cleared, build output unchanged), but n8n's own community-node linter rejects any `overrides`/`resolutions` field (`@n8n/community-nodes/no-overrides-field`), and the same rules are used to verify community nodes. Keeping the package verifiable wins; these alerts close when n8n updates `@n8n/node-cli`.

Security tooling run on this repository: `npm audit`, Semgrep (`p/typescript`, `p/javascript`, `p/secrets`: 0 findings) and gitleaks over the whole git history (0 leaks).
