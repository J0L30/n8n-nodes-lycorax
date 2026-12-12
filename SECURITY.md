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
