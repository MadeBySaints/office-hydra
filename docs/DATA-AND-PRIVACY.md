# Your data and privacy

## Where your data lives

| Data | Location |
| --- | --- |
| Documents, workbooks and decks | `%APPDATA%\OfficeHydra\Local Storage\leveldb\` (managed by the app) |
| Photo projects | `%APPDATA%\OfficeHydra\photos\` |
| Automatic backups (last 7) | `%APPDATA%\OfficeHydra\backups\` |
| Per-file version snapshots (last 10) | `%APPDATA%\OfficeHydra\versions\` |
| Connector credentials | `%APPDATA%\OfficeHydra\connectors.json` — an OS-encrypted `safeStorage`/DPAPI envelope |
| Full JSON backup | Rail → **Back up** (downloads one file) |

On Linux the profile is `~/.config/OfficeHydra`; `photos/`, `backups/`,
`versions/` and `connectors.json` sit under it in the same way.

Documents, workbooks and decks share a **64 MiB desktop storage budget**; browser
preview uses 5 MiB. Photos keep their separate disk store. The storage meter
shows usage, and file creation refuses over-budget payloads without leaving an
empty file entry. Macro-enabled Office files can preserve an opaque VBA project
up to 16 MiB within the overall budget; VBA is never executed.

Connector credentials are encrypted at rest with your OS user account (DPAPI on
Windows, the system keyring on Linux). They are not included in automatic
backups or the JSON backup. A copied profile or a different OS account cannot
decrypt them; re-enter the credential there.

## Privacy and security

- **No telemetry, accounts, ads or cloud sync.** The app makes no network request
  unless you use a connector or open a link.
- **The renderer has no Node access.** The shell uses context isolation, a
  sandboxed preload bridge, a navigation guard and a Content Security Policy.
- **Connector credentials stay in the main process.** The UI receives only a
  redacted summary and cannot read the token back.
- **Links open in your browser.** The app window cannot navigate away from its
  own origin.
- **Imports are treated as data.** Word, Excel, PowerPoint and PDF imports are
  parsed structurally; unsupported objects are reported and skipped rather than
  executed.

Found a vulnerability? Please follow [SECURITY.md](../SECURITY.md) instead of
opening a public issue with details or credentials.
