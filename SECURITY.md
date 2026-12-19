# Security policy

## Supported versions

Security fixes are provided for the current **3.1.x** release line.

## Reporting a vulnerability

Please do **not** report a security problem in a public issue, a pull request or on
Discord. Report it privately, either way:

- the [OfficeHydra security report form](https://hydrasoftware.dev/contact?reason=security&project=officehydra), or
- email <officehydra-reports@hydrasoftware.dev>.

The full [security policy](https://hydrasoftware.dev/security) covers testing rules and safe harbor.

Include the affected version, operating system, reproduction steps and the impact. Do not
include real Discord tokens, webhook URLs, SMTP passwords or private documents. Replace
secrets with obvious placeholders.

## Scope

Useful reports include:

- a way for imported content or a connector response to execute code or escape
  the app origin;
- access to connector credentials or the profile by another website;
- a path traversal in the local asset protocol or an import path;
- a crash or data-loss bug triggered by a malformed document.

The app is local-first. Connector traffic goes only to the endpoint the user
configures, and credentials are stored in an OS-encrypted `safeStorage` envelope.
Windows DPAPI protects credentials from other Windows accounts; it does not
protect them from malicious processes already running as the same user. That is
a platform limitation, not a claim of per-app isolation.
