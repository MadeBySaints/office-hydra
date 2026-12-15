<p align="center">
  <img src="assets/icons/officehydra.png" alt="OfficeHydra logo: a three-headed hydra rising over a document, a spreadsheet and a presentation" width="200">
</p>

# OfficeHydra

**Docs, Sheets, Slides and Photos in one local-first desktop app.**

OfficeHydra is a small office suite built around a single window and a single
local profile. There is no account, no cloud sync and no telemetry. Documents,
workbooks, decks and photo projects stay on the machine unless you explicitly
export or share them.

[Download](https://github.com/MadeBySaints/office-hydra/releases/latest) ·
[Format support and limits](docs/COMPATIBILITY.md) ·
[Report a bug](https://github.com/MadeBySaints/office-hydra/issues/new/choose) ·
[MIT licensed](LICENSE)

## Download

Get the newest files from the
[latest release](https://github.com/MadeBySaints/office-hydra/releases/latest):

| File | For |
| --- | --- |
| `OfficeHydra-Setup-<version>.exe` | Windows 10 or 11: installs for your account, no administrator rights, with Start Menu and optional Open With entries |
| `OfficeHydra-<version>-portable.exe` | Windows: a single file you can run from anywhere, no install |
| `officehydra-<version>-x86_64.AppImage` | Linux x64: make it executable and run it |
| `SHA256SUMS.txt` | Checksums, so you can confirm a download is intact |

> [!IMPORTANT]
> The Windows files are **not code-signed**. Windows SmartScreen will probably say
> "Windows protected your PC" the first time. Choose **More info**, then
> **Run anyway**. Smart App Control or an antivirus program may block or flag an
> unsigned app; if so, you can build it yourself instead (see
> [Build it yourself](#build-it-yourself)). OfficeHydra never needs an account
> and never sends your documents anywhere.

The installer is built on GitHub from this source by
[a public workflow](.github/workflows/release.yml), which also runs the tests, the
packaged smoke test and an install, launch and uninstall check before it attaches
anything to a release.

## Screenshots

The screenshots below come from a live run with a seeded scratch profile. The
content is sample data created for the README, not a mockup.

| Docs | Sheets |
| --- | --- |
| ![Docs editing a launch brief](docs/screenshots/docs.png) | ![Sheets showing a quarterly budget](docs/screenshots/sheets.png) |

| Slides | Photos |
| --- | --- |
| ![Slides editing an all-hands deck](docs/screenshots/slides.png) | ![Photos editing a poster](docs/screenshots/photos.png) |

## What is inside

### Docs

Write long-form documents with headings, lists, tables, images and links. Find
and replace across the open document or every document; insert images with an
automatic size budget; export to Word (`.docx`), Markdown, HTML, plain text or
PDF; import Word documents with headings, runs, lists, tables and pictures,
plus AbiWord (`.abw`/`.zabw`), RTF, Markdown, EPUB and OpenDocument. Export to
genuine `.doc`, `.odt`/`.fodt`, `.rtf` or `.epub` as well as `.docx`. Legacy DOC
export preserves common run formatting, tables and inline PNG/JPEG pictures.

### Sheets

Build workbooks with formulas, named ranges, cross-sheet references, formats,
borders, merged cells, frozen rows, conditional formatting and list/number
validation. Import `.xlsx`, `.xls`, `.ods`, `.csv` and typed `.dif` values, plus
supported records from XLSB, DBF, Lotus WK1 and SYLK files. Export styled data,
formulas and merges to `.xlsx`, `.xls` or `.ods`/`.fods`; XLSX also carries
supported conditional rules, validation and live charts. Chart types include
column, stacked column, bar, line, area, pie, doughnut and scatter.

The grid supports Excel reference bounds (1,048,576 rows × 16,384 columns) with
row/column windows and sparse export. Filled data and dense operations have
explicit resource budgets. Legacy XLS retains its own 65,536 × 256 bounds and
refuses out-of-bounds export. PDF and CSV export are included.

### Slides

Create decks with a deck master, per-layout overrides, rich text, images, tables,
element builds and transitions. Present in a separate presenter window with
speaker notes, next-slide preview and a timer. Export to PowerPoint (`.pptx`),
legacy PowerPoint (`.ppt`/`.pps`), OpenDocument (`.odp`/`.fodp`), PDF or HTML.
Native PPT/PPS exports retain editable text and PNG/JPEG pictures; tables become
text boxes, and notes, builds and transitions are omitted with a notice.

Import PowerPoint and ODP decks from the home screen, or open a PDF or image set
there. PDF text rotation and text/choice/checkbox/radio values remain editable;
exports flatten form values. Import common Visio (`.vsdx`) and OpenDocument
Drawing (`.odg`) geometry as SVG image layers, with editable text. Drawing
geometry and layout support are partial.

### Photos

Edit photos on a Fabric.js canvas with tabs, saved and pinned projects,
non-destructive crop and resize, tone controls, curves and levels, layers,
groups, masks, blends, text, shapes, annotation and redaction. Export PNG/JPEG
or hand an image to Docs or Slides.

### One window, real hand-offs

The rail switches between programs without opening another window. A table or
chart can move from Sheets into Docs; an image can move from Photos into Docs or
Slides. The file browser, command palette, global search, version history,
backups and theme settings are shared by the suite.

### Connectors are bring-your-own

Discord, Slack-compatible webhooks, generic webhooks and SMTP email use
credentials you provide. The renderer never receives a token or SMTP password;
the main process holds it and performs the request. Requests go only to the
endpoint you configure. There is no bundled key, relay or analytics service.

## Build it yourself

You do not have to: the [Download](#download) section has ready-made files. Build
from source if you prefer to check what you run, or if Windows blocks the unsigned
download. Windows is the supported platform; Linux x64 builds to an AppImage. The
detailed guide is [BUILDING.md](BUILDING.md).

### What you need

- Windows 10 or Windows 11, 64-bit, **or** Linux x64.
- Internet access for the first build (npm packages, Electron and NSIS on
  Windows).
- About 1 GB free for dependencies and output.
- On Windows, no Node.js install is required: `build.cmd` uses Node 20+ if
  present, otherwise downloads a private Node 22 runtime into `.build/` and
  verifies its SHA-256.
- On Linux, install Node.js 20+ and npm first.
- No Git required; no administrator rights.

### Double-click build

1. **Clone** the repository:
   ```bash
   git clone https://github.com/MadeBySaints/office-hydra.git
   ```
   Or use **Code → Download ZIP**, then **Extract All**. If you downloaded a ZIP
   that Windows marks as blocked, right-click it → **Properties** → **Unblock**
   before extracting; the build script is otherwise still a downloaded file.
2. Open the source folder and double-click **`build.cmd`**.
3. Wait while it installs the lockfile dependencies, runs the regression suite and
   builds both outputs. The first build usually takes 5–10 minutes.
4. The console prints the paths and offers to open the build folder.

### Build on Linux

Linux has a script instead of a double-click file:

```bash
git clone https://github.com/MadeBySaints/office-hydra.git
cd office-hydra
chmod +x build.sh
./build.sh
```

It runs the same steps as the Windows builder and writes one AppImage. Linux
needs FUSE to run an AppImage; if FUSE is missing, start it with
`--appimage-extract-and-run`. There is no installer, Start Menu entry or file
association on Linux: run the AppImage from where you keep it, and open files
from inside the app. Connector credentials need a system keyring (`libsecret` or
`gnome-keyring`); without one, OfficeHydra reports that saving failed instead of
writing the credential in plain text.

### Build outputs

| Output | Use |
| --- | --- |
| `dist\office\OfficeHydra.exe` | Portable app; no installer |
| `dist\office\win-unpacked\OfficeHydra.exe` | Unpacked app |
| `dist\installers\office\OfficeHydra Setup 3.1.0.exe` | Per-user installer with Start Menu and optional Open With entries |
| `dist/linux/officehydra-3.1.0-x86_64.AppImage` | Linux AppImage; no installer |
| `dist/linux/linux-unpacked/officehydra` | Unpacked Linux app (console output works here) |

The installer never takes over your default document handler and keeps
`%APPDATA%\OfficeHydra` on uninstall. The portable and installed builds share
the same profile. The Linux AppImage has no installer, no Start Menu entry and no
Open With entries.

### About the Windows warning

The installer and the portable exe are **unsigned**: Windows cannot verify a
publisher, so SmartScreen warns about a downloaded copy, and Smart App Control or
antivirus software may as well. A copy you build yourself has no
"downloaded from the internet" mark, so it usually avoids the SmartScreen
warning. A code-signing certificate is a possible future step; see
[docs/SIGNING.md](docs/SIGNING.md).

### Updating

There is no automatic updater yet. To update, download the newer installer and run
it; it installs over the old version. If you built from source, run `git pull`,
then double-click `build.cmd` on Windows or run `./build.sh` on Linux. Your profile
is separate from the program and the source folder: `%APPDATA%\OfficeHydra` on
Windows, or `~/.config/OfficeHydra` on Linux. Back it up from the rail before a
major change if the files matter.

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

Found a vulnerability? Please follow [SECURITY.md](SECURITY.md) instead of
opening a public issue with details or credentials.

## Known limitations

OfficeHydra is a focused local desktop suite. It does not cover every LibreOffice
or Microsoft Office format and feature. See the
[compatibility matrix](docs/COMPATIBILITY.md) for format-specific fidelity and
resource budgets.

- Windows 10/11 x64 is the supported platform. Linux x64 builds from source as
  an AppImage, without an installer, Start Menu entry or file associations.
- Builds are **unsigned**. Building locally normally avoids the downloaded-file
  SmartScreen warning, but Windows Smart App Control and antivirus products can
  still warn. See [docs/SIGNING.md](docs/SIGNING.md) if you ever want a
  maintainer-signed binary instead.
- DOCX/PPTX/XLSX/ODF import is structural, not lossless. Themes, masters,
  effects, SmartArt and unsupported media may be dropped or reported. Legacy
  `.doc`/`.ppt` keep more formatting and pictures but still not every effect.
- Native DOC and PPT/PPS export preserve common content, with named limits.
  Advanced Word layout, merged DOC table cells, PPT table structure and legacy
  presentation effects are incomplete. ODF, RTF and EPUB cannot carry VBA;
  macro-enabled OOXML preserves VBA bytes without execution or signatures.
- PDF import keeps positioned text, rotation, inert form values and notes.
  Complex fonts, graphics and annotation appearances can differ. Up to 1,000
  selected pages import within resource budgets; larger inputs request a
  smaller range. Only the Standard PDF security handler is supported. PDF
  actions/scripts never run, and exported form values are flattened.
- Modern iWork files depend on embedded PDF previews, rather than native IWA
  editing. WordPerfect import primarily extracts paragraphs. WPS, HWP, PUB,
  legacy VSD, databases and a dedicated formula-document editor are unsupported.
- Spreadsheet formulas, charts and drawing geometry remain subsets of the
  source formats. VSDX/ODG vector layers are not individually editable shapes;
  advanced routing, custom geometry and live diagram behavior are incomplete.
- There is no real-time collaboration, cloud storage or automatic updater yet.
  Pull the latest source and rebuild to update.
- “Office” in the product name is descriptive; OfficeHydra is not affiliated
  with or endorsed by Microsoft.

## Development

OfficeHydra is plain HTML/CSS/JS in an Electron shell. There is no build step for the
renderer and no framework.

```bash
npm ci                  # install the lockfile exactly (or double-click build.cmd)
npm start              # run the app with one window
npm test               # node:test: ZIP/OOXML/PDF/ODF/formula/writer/migration/path/package tests
npm run package        # build the portable executable in dist/office/
npm run package:linux  # build the Linux x64 AppImage in dist/linux/
npm run installer      # build the per-user NSIS setup in dist/installers/office/
```

For a non-developer build, use [BUILDING.md](BUILDING.md) and the double-click
`build.cmd`; it handles Node, dependencies, tests and both outputs.

See [AGENTS.md](AGENTS.md) for the architecture and conventions,
[index.md](index.md) for the file map and [wiki.md](wiki.md) for the data model,
packaging notes and troubleshooting.

The README screenshots can be regenerated from a seeded scratch profile with:

```bash
OFFICEHYDRA_USER_DATA="$TEMP/qo-readme-shots" \
  npx electron desktop/capture-readme.js
```

This writes `docs/screenshots/{docs,sheets,slides,photos}.png`.

## Reporting bugs and contributing

Use the **Report an issue** link in the app's rail, or open the
[issue chooser](https://github.com/MadeBySaints/office-hydra/issues/new/choose).
Please include:

- the OfficeHydra version (currently **3.1.0**),
- your OS and version, and whether you used `build.cmd`, `build.sh` or a manual
  build,
- clear steps to reproduce, expected and actual behavior,
- a screenshot or a minimal sample file when it is safe to share.

**Never paste Discord tokens, webhook URLs, SMTP passwords or private document
contents into an issue.**

Pull requests are welcome. Keep changes small and focused, preserve existing
storage keys and file formats, run `npm test`, and include a regression test for
a bug fix. Read [CONTRIBUTING.md](CONTRIBUTING.md) first.

## License

OfficeHydra is released under the [MIT License](LICENSE).

Third-party notices are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
The packaged Windows app also includes Electron's `LICENSE.electron.txt` and
Chromium's `LICENSES.chromium.html`.

## Credits

Built with [Electron](https://www.electronjs.org/) and
[Fabric.js](https://fabricjs.com/). Fabric.js is vendored unmodified under its
MIT license; its notice is in [vendor/fabric.LICENSE](vendor/fabric.LICENSE).
The OfficeHydra name and icon are part of this project.
