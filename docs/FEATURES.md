# What OfficeHydra can do

Everything below is also summarised in the [README](../README.md). Format-by-format
limits are in the [compatibility matrix](COMPATIBILITY.md).

## Docs

Write long-form documents with headings, lists, tables, images and links. Find
and replace across the open document or every document; insert images with an
automatic size budget; export to Word (`.docx`), Markdown, HTML, plain text or
PDF; import Word documents with headings, runs, lists, tables and pictures,
plus AbiWord (`.abw`/`.zabw`), RTF, Markdown, EPUB and OpenDocument. Export to
genuine `.doc`, `.odt`/`.fodt`, `.rtf` or `.epub` as well as `.docx`. Legacy DOC
export preserves common run formatting, tables and inline PNG/JPEG pictures.

## Sheets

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

## Slides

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

## Photos

Edit photos on a Fabric.js canvas with tabs, saved and pinned projects,
non-destructive crop and resize, tone controls, curves and levels, layers,
groups, masks, blends, text, shapes, annotation and redaction. Export PNG/JPEG
or hand an image to Docs or Slides.

## One window, real hand-offs

The rail switches between programs without opening another window. A table or
chart can move from Sheets into Docs; an image can move from Photos into Docs or
Slides. The file browser, command palette, global search, version history,
backups and theme settings are shared by the suite.

## Connectors are bring-your-own

Discord, Slack-compatible webhooks, generic webhooks and SMTP email use
credentials you provide. The renderer never receives a token or SMTP password;
the main process holds it and performs the request. Requests go only to the
endpoint you configure. There is no bundled key, relay or analytics service.
