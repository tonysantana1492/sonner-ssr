# Security policy

| Version | Security fixes |
| --- | --- |
| 2.6 | Yes |
| 2.5 and older | No. [Move to 2.6](CHANGELOG.md) |

Report security issues privately [through GitHub](https://github.com/tonysantana1492/sonner-ssr/security/advisories/new), or email the maintainer address listed in package.json. Include affected versions and a minimal sanitized reproduction. Do not post secrets or user data.

Avoid 1.x server rendering in multi-user deployments. Migrate to a reviewed build with per-request storage. Version 2.x signs short-lived notifications using Web Crypto HMAC-SHA-256. Use a dedicated random secret (at least 32 bytes) shared by your replicas. Rotating it invalidates pending events. Never send the secret to the client.

Public messages, the default, are read in the browser without checking the signature, because the secret never leaves the server. In production their cookies have the `__Host-` prefix, which browsers accept only over HTTPS and from the same host, so a subdomain cannot plant one. A script already running on your page can, as it can show any text. Messages with a `scope` have a different cookie name, and only the server reads them after verifying the signature. Do not send with `secure: false` in production.

Signing protects the server reader against altered payloads. It does not hide text, prevent replay during the TTL, or make browser UI authoritative. Use trusted per-session, per-tenant scopes for account-specific operations. Keep sensitive data out of notifications. Browser deletion needs readable cookies. Malformed cookies and budget exhaustion can prevent delivery. Do not make critical business operations depend on notifications or retry completed writes solely because a flash failed. Protect your own actions and routes with authorization, origin checks and rate limits.
