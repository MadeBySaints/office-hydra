# Format support and remaining limits

Verified against the December 2026 compatibility expansion. OfficeHydra remains a
small suite rather than a full LibreOffice implementation. Open extra formats
through **Open file**; desktop file associations cover fewer formats.

| Area | Available | Remaining limits |
| --- | --- | --- |
| Word | DOCX/DOCM and genuine DOC import/export, common runs, tables and pictures | Advanced layout, tracked changes, fields, embedded objects and complete header/footer fidelity vary by format. DOC export supports inline PNG/JPEG, not arbitrary image formats. Merged table cells, native list numbering and clickable links are not preserved in legacy DOC. |
| PowerPoint | PPTX/PPTM, ODP/FODP and genuine binary PPT/PPS export | PPT/PPS flatten tables into editable text boxes and omit notes/builds/transitions, with a notice. PPT/PPS accept up to 1,000 slides, fewer than 1,024 shapes per slide, and PNG/JPEG pictures. SmartArt, advanced effects and embedded objects remain incomplete. |
| Excel | XLSX/XLSM, ODS/FODS, XLS, CSV; 1,048,576 rows × 16,384 columns | Bounds describe cell references, not filled capacity. Formula, validation and chart support remain a subset. ODS/FODS retain values/formulas/styles/merges/sizes; native charts, rules, validation and names are not exported there. XLSX preserves the supported versions of those features. XLS itself is limited to 65,536 × 256; out-of-bounds export is refused. |
| Charts | Column, stacked column, bar, line, area, pie, doughnut, scatter | Up to 12 series and 500 points; advanced Excel charts and styling remain incomplete. |
| PDF | Positioned editable text, rotation, picture/vector layers, notes, Standard-handler encryption and inert form controls | Up to 1,000 selected pages within storage budget. Complex fonts/graphics and annotation appearances can differ. No source-PDF modification, action/script execution or live AcroForm export; exports flatten current values. |
| AbiWord | ABW/ZABW rich text, lists, nested tables, safe links and embedded raster pictures | Import only; fields, sections, unsupported styles and advanced objects remain partial. |
| DIF | Typed Software Arts DIF spreadsheet values | Import only; formatting and formulas are not carried by this reader. |
| Visio | VSDX page/master relationships, cached basic geometry, groups, pictures and editable text | Import only; vector layer is an SVG image. ShapeSheet formulas, advanced geometry, rich/rotated text and live diagram semantics remain partial. |
| OpenDocument Drawing | ODG pages, basic rect/ellipse/line/polygon/path geometry, supported transforms, text and raster pictures | Vectors become one SVG image layer; text uses the existing title/body layout. Custom geometry, advanced routing, gradients/hatches and embedded SVG pictures are skipped/reported. No native ODG export. |
| iWork | Legacy XML text and modern Pages/Numbers/Keynote embedded PDF preview recovery | No native IWA editing or native iWork export. A package without a usable preview may not open. Numbers text recovery retains a 10,000-line per-page budget and does not reconstruct cells/formulas. |
| WordPerfect | WPD paragraph extraction | Formatting, tables, pictures and document structures remain incomplete; no WPD export. |
| Macros | Byte-exact opaque VBA preservation through DOCM/XLSM/PPTM, up to 16 MiB | Never executed. Signatures and unsupported macro systems are not preserved. Save can fail if the whole document exceeds storage. |
| Other documents | ODT/FODT, RTF, EPUB, Markdown, HTML and plain text | Format-specific fields and layout vary; conversion is not lossless. |
| Other spreadsheets | XLSB, DBF, WK1, SYLK imports | Readers preserve supported records, not every source feature. |
| Unimplemented | — | WPS, HWP, PUB, legacy VSD, Access/Base databases, a dedicated math editor and full LibreOffice feature parity. |

The screenshot below uses generated sample data in a hidden verification
profile; the controls edit inert PDF values.

![Editable imported PDF form values](screenshots/pdf-forms.png)

## Resource budgets

Desktop documents share a conservative **64 MiB** operating budget in the
existing profile; browser preview uses 5 MiB. Photos retain their separate disk
store. File creation refuses oversized payloads and rolls back a failed index
write. Existing profile paths and storage keys are unchanged. The pinned Electron
engine has a larger localStorage ceiling; the app deliberately leaves headroom.

Spreadsheet storage and XLSX/ODS/FODS export are sparse. Dense formatting,
copying and common bulk actions have a 200,000-cell budget; CSV export permits
1,000,000 cells, printing/PDF 50,000, and criteria formulas 250,000. Whole-column
basic aggregates visit populated cells. These budgets prevent a full Excel-sized
rectangle from freezing the renderer.

PDF import accepts files up to 80 MiB, at most 20,000 editable boxes per page,
50,000 text runs and 20,000 painted paths. A storage-budget or page-count error
asks for a smaller page range instead of silently stopping at page 20. The
page-image fallback is budgeted separately and may require splitting a large PDF.

ABW gzip expansion is bounded to 24 MiB; embedded images retain the Docs image
budget. VSDX import has a 200-page, 20,000-shape-node and 16 MiB generated-vector
budget. ODG additionally bounds each XML part to 12 MiB, with 200 pages, 20,000 shapes, 16 MiB generated SVG and 32 MiB aggregate raster data. Unsupported geometry is reported rather than fabricated.

## Verification

`npm test` covers parsed fixtures, binary container records, format round trips,
range/form/rotation handling, formula and chart behavior. The packaged `--smoke`
run uses a disposable profile and verifies actual form controls, dense text,
a project larger than the former 2 MiB VBA limit, new importer registration,
native PPT output, and sparse far-corner scrolling/export.

Native DOC/PPT/PPS output is also checked with headless LibreOffice: converted
OOXML must retain editable text, tables/images where applicable, slide order and
rotation. Independent producer fixtures include LibreOffice DIF and ODF files;
ABW and VSDX tests also exercise upstream producer files. Passing these checks
supports the listed operations; it does not establish lossless conversion of
arbitrary files.
