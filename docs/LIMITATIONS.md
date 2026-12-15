# Known limitations

OfficeHydra is a focused local desktop suite. It does not cover every LibreOffice
or Microsoft Office format and feature. See the
[compatibility matrix](COMPATIBILITY.md) for format-specific fidelity and
resource budgets.

- Windows 10/11 x64 is the supported platform. Linux x64 is an AppImage, without an
  installer, Start Menu entry or file associations.
- The Windows files are **unsigned**, so SmartScreen, Smart App Control or antivirus
  software can warn about a download. A copy you build yourself normally avoids the
  SmartScreen warning. See [docs/SIGNING.md](SIGNING.md).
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
  To update, install the newer release.
- “Office” in the product name is descriptive; OfficeHydra is not affiliated
  with or endorsed by Microsoft.
