<p align="center">
  <img src="assets/icons/officehydra.png" alt="OfficeHydra logo: a three-headed hydra rising over a document, a spreadsheet and a presentation" width="180">
</p>

# OfficeHydra

**Write, calculate, present and edit photos in one program that keeps everything on your computer.**

OfficeHydra puts a word processor, a spreadsheet, a slide maker and a photo editor in one window. It opens and saves
Word, Excel and PowerPoint files, needs no account, and sends nothing to anyone.

[Download](https://github.com/MadeBySaints/office-hydra/releases/latest) ·
[Report a problem](https://github.com/MadeBySaints/office-hydra/issues/new/choose) ·
[MIT licensed](LICENSE)

## Download

Get the newest files from the [latest release](https://github.com/MadeBySaints/office-hydra/releases/latest).

| You use | Download |
| --- | --- |
| **Windows 10 or 11** (most people) | `OfficeHydra-Setup-<version>.exe`. Open it and follow the steps. No administrator rights needed. |
| **Windows, without installing** | `OfficeHydra-<version>-portable.exe`. A single file you can run from anywhere. |
| **Linux** (64-bit) | `officehydra-<version>-x86_64.AppImage`. Make it executable, then run it. |

> [!NOTE]
> **Windows may warn you the first time.** The files are not code-signed, so Windows can show
> "Windows protected your PC". Choose **More info**, then **Run anyway**. If your antivirus program
> blocks it, you can [build it yourself](#build-it-yourself) instead.

Each release also has a `SHA256SUMS.txt` file so you can check a download is intact. The files are built on
GitHub from this source code by [a public workflow](.github/workflows/release.yml), after the tests pass.

## What it looks like

| Docs | Sheets |
| --- | --- |
| ![Docs editing a launch brief](docs/screenshots/docs.png) | ![Sheets showing a quarterly budget](docs/screenshots/sheets.png) |

| Slides | Photos |
| --- | --- |
| ![Slides editing an all-hands deck](docs/screenshots/slides.png) | ![Photos editing a poster](docs/screenshots/photos.png) |

These are real screenshots of the app with sample content.

## What you can do

- **Docs:** write letters, reports and notes with headings, lists, tables and pictures. Open and save Word
  (`.docx`), and also PDF, Markdown, HTML, RTF, OpenDocument and EPUB.
- **Sheets:** formulas, charts, formatting and large tables. Open and save Excel (`.xlsx`, `.xls`),
  OpenDocument and CSV.
- **Slides:** build decks with notes, transitions and a presenter window with a timer. Open and save
  PowerPoint (`.pptx`, `.ppt`), and export PDF or a web page.
- **Photos:** crop, adjust colour, use layers, add text and shapes, hide private details. Save PNG or JPEG.
- **Move work between them:** a table or chart from Sheets can go into Docs, and a photo into Docs or Slides.
- **Optional:** send a message to Discord, a Slack-style webhook or email, using your own login details.

The full list is in [docs/FEATURES.md](docs/FEATURES.md), and [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md)
explains exactly how well each file type is supported.

## Your files and your privacy

- Everything stays **on your computer**, in a folder in your user profile (`%APPDATA%\OfficeHydra` on Windows).
- **No account, no cloud, no ads and no tracking.** The app only goes online if you use the optional connectors
  or click a link, and then only to the address you chose.
- It makes **automatic backups**, and the **Back up** button in the left bar saves everything to one file.
- Files you open are read as data. Macros and scripts inside them are never run.

Details, including where each kind of file is kept, are in [docs/DATA-AND-PRIVACY.md](docs/DATA-AND-PRIVACY.md).

## Good to know

- Windows 10 and 11 (64-bit) are supported. Linux is an AppImage without an installer.
- OfficeHydra does not do everything Microsoft Office or LibreOffice does. Opening a complex file may lose some
  effects. See [docs/LIMITATIONS.md](docs/LIMITATIONS.md).
- There is no automatic updater yet. To update, download the newest installer and run it; your files stay
  where they are.
- "Office" in the name is descriptive. OfficeHydra is not affiliated with or endorsed by Microsoft.

## Build it yourself

You do not have to, but you can: it is useful if you want to check what you run, or if Windows blocks the
download. On Windows, download the source and double-click **`build.cmd`**; on Linux, run **`./build.sh`**. No
Node.js install or administrator rights are needed on Windows. The full guide is [BUILDING.md](BUILDING.md).

## Help and contributing

- **Something wrong?** Use **Report an issue** in the app's left bar, or the
  [issue page](https://github.com/MadeBySaints/office-hydra/issues/new/choose). Please do not paste passwords,
  webhook addresses or private documents into an issue.
- **Found a security problem?** Please follow [SECURITY.md](SECURITY.md) rather than opening a public issue.
- **Want to help?** Pull requests are welcome; start with [CONTRIBUTING.md](CONTRIBUTING.md). Developers can find
  the commands in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md), the architecture in [AGENTS.md](AGENTS.md), the file
  map in [index.md](index.md) and notes in [wiki.md](wiki.md).

## License and credits

OfficeHydra is released under the [MIT License](LICENSE). Third-party notices are in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). It is built with [Electron](https://www.electronjs.org/) and
[Fabric.js](https://fabricjs.com/). The OfficeHydra name and icon are part of this project.
