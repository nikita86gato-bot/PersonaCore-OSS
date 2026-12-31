# Security policy

PersonaCore OSS is an experimental simulation toolkit, not a production-ready SDK.
No production support commitment or guaranteed response time is offered. Fixes are
prepared against the current development branch; older snapshots are not maintained
as separate security branches.

## Report a vulnerability privately

Do not post exploit details, credentials, personal conversations, imported histories,
or other sensitive information in public issues or pull requests.

If GitHub displays **Security → Report a vulnerability**, use the repository's
[private reporting form](https://github.com/nikita86gato-bot/PersonaCore-OSS/security/advisories/new).
Availability depends on the repository settings; it has not been verified for this
local preparation. If the form is unavailable, open an issue containing only a
request for a private reporting channel. Wait for that channel before sharing
details. No public reproduction or attachment is necessary for that request.

In the private report, include the affected version or commit, Node.js version,
expected and observed behavior, impact, and a minimal synthetic example. Remove
tokens, identifiers, and real user data. Coordinate disclosure with the maintainer.

## Boundaries

See the [threat model](docs/THREAT-MODEL.md) and [API and limits](docs/API.md).
An imported action history is not proof of consent or authorship. Applications
must obtain authorization independently. Do not put real personal data in fixtures,
test output, issues, or release artifacts.
