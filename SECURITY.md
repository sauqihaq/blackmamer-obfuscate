# Security and responsible use

## Report a vulnerability privately

Use [GitHub private vulnerability reporting](https://github.com/sauqihaq/blackmamer-obfuscate/security/advisories/new).
Sign in and select **Report a vulnerability** on the repository's Security tab.
Please keep details out of public issues and pull requests until a fix or mitigation is available.

Include the affected tag or commit, component, target runtime and version,
deployment mode, impact, and minimal steps to reproduce on your own local instance.
Use synthetic input and redact tokens, customer scripts, license keys, database
URLs, generated key files and identifiers. If a credential has leaked, revoke
or rotate it promptly.

Maintainers review the report privately, reproduce the issue, and coordinate
a fix and disclosure with the reporter. Security fixes target the latest stable
V4 release and `main`. For older versions, check whether the current version
is affected. Please report suspected vulnerabilities even if you cannot confirm
the version.

## Responsible use

Use BLACKMAMER with code and systems you own or have permission to test.
Do not use the hosted service to conceal malware, steal credentials, bypass
platform protections or interfere with other users. Keep testing local and
isolated. Do not probe production deployments or submit third-party scripts
without authorization. These are service and community guidelines. The
[MIT license](LICENSE) governs the original source.

## Deployment checklist

- Treat submitted scripts and generated output as untrusted. Avoid running
  them on the API host. Use isolated environments for runtime tests.
- Keep privileged logic on the server. Standalone scripts expose material
  needed for execution. Client-side obfuscation cannot keep secrets.
- Use test credentials in development. Keep production secrets out of
  source control, client scripts, logs, issue reports and benchmark data.
- Review [Roblox trust boundaries](docs/ROBLOX_CLIENT_SERVER_SECURITY.md)
  and [Server Vault configuration](docs/V4_SERVER_RUNTIME_KEY_VAULT.md)
  before deploying a server integration.
