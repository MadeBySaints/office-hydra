"use strict";

/* Every writer is checked two ways: the container must have the structure the
   format requires, and the existing reader must read back the things a user
   would notice. Document import is file-format independent by then, so a
   fixture opened through a reader can also be written to any other format. */

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const W = require("../js/formats/writers.js");
const Odf = require("../js/formats/odf.js");
const Rtf = require("../js/formats/rtf.js");
const Epub = require("../js/formats/epub.js");
const Doc = require("../js/formats/doc.js");
const Xls = require("../js/formats/xls.js");
const Cfb = require("../js/formats/cfb.js");

const FIXTURES = path.join(__dirname, "fixtures");
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const HTML = '<h1>Quarterly report</h1>' +
  '<p style="text-align:center">Plain <b>bold</b> <i>italic</i> <u>under</u> <s>gone</s> ' +
  '<a href="https://example.com">link</a></p>' +
  "<ul><li>One</li><li>Two</li></ul><ol><li>First</li></ol>" +
  "<table><tbody><tr><th>Item</th><th>Total</th></tr><tr><td>Alpha</td><td>7</td></tr></tbody></table>" +
  '<figure><img src="' + PNG + '" width="120" height="80" alt="dot"><figcaption>A dot</figcaption></figure>';

const text = bytes => new TextDecoder("utf-8").decode(bytes);

function unzip(bytes){
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for(let at = bytes.length - 22; at >= 0; at--){
    if(view.getUint32(at, true) === 0x06054b50){ eocd = at; break; }
  }
  assert.notEqual(eocd, -1, "a readable ZIP end record");
  const count = view.getUint16(eocd + 10, true);
  let at = view.getUint32(eocd + 16, true);
  const out = {};
  for(let index = 0; index < count; index++){
    assert.equal(view.getUint32(at, true), 0x02014b50);
    const nameLength = view.getUint16(at + 28, true);
    const extra = view.getUint16(at + 30, true);
    const comment = view.getUint16(at + 32, true);
    const size = view.getUint32(at + 24, true);
    const local = view.getUint32(at + 42, true);
    const name = text(bytes.subarray(at + 46, at + 46 + nameLength));
    const localName = view.getUint16(local + 26, true);
    const localExtra = view.getUint16(local + 28, true);
    const start = local + 30 + localName + localExtra;
    out[name] = bytes.subarray(start, start + size);
    at += 46 + nameLength + extra + comment;
  }
  return out;
}

function mediaOf(entries){
  const media = {};
  Object.keys(entries).forEach(name => {
    if(!/^Pictures\//i.test(name)) return;
    const ext = (name.split(".").pop() || "").toLowerCase();
    const mime = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "gif" ? "image/gif" :
      ext === "svg" ? "image/svg+xml" : "image/png";
    media[name] = "data:" + mime + ";base64," + Buffer.from(entries[name]).toString("base64");
  });
  return media;
}

function fixture(name){ return unzip(new Uint8Array(fs.readFileSync(path.join(FIXTURES, name)))); }

const BOOK = {
  freeze: true,
  freezeCol: true,
  valueOf(tab, ref){ return ref === "B3" ? 14 : ref === "E2" ? 1 : undefined; },
  tabs: [{
    name: "Budget",
    cells: { A1: "Item", B1: "Total", A2: "Alpha", B2: "7", C2: "25%",
      A3: "Beta", B3: "=SUM(B2:B2)*2", D3: "2026-12-11", E2: '=COUNTIF(B2:B3,">7")' },
    style: { A1: { b: 1, bg: "#fff2cc" }, C2: { f: "pct" }, B3: { i: 1, f: "int" } },
    charts: [], rules: [], validations: [],
    merges: [{ r1: 0, c1: 0, r2: 0, c2: 1 }],
    widths: { 0: 180 }, heights: { 0: 30 }
  }]
};

const THEME = { bg: "#fffdf8", ink: "#241f35", muted: "#6d657c" };
const DECK = {
  accent: "#c43e1c",
  slides: [
    { title: "Opening", titleHtml: "Opening <b>slide</b>", body: "One",
      bodyHtml: "One<br>Two", notes: "Speaker note", layout: "title",
      images: [{ src: PNG, x: 60, y: 50, w: 20, h: 20 }], tables: [] },
    { title: "Data", titleHtml: "Data", body: "Some", bodyHtml: "<p>Some <i>numbers</i></p>",
      notes: "", layout: "content", images: [],
      tables: [{ x: 10, y: 40, w: 80, h: 40, rows: 2, cols: 2, header: true,
        cells: [["Item", "Total"], ["A", "7"]] }] }
  ]
};

test("ODT is a real OpenDocument package with mimetype first", () => {
  const bytes = W.odt({ title: "Report", html: HTML,
    page: { margins: "normal", header: "Q4", footer: "Confidential", numbers: true } });
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.equal(view.getUint16(8, true), 0, "the mimetype entry is stored, not deflated");
  const nameLength = view.getUint16(26, true);
  assert.equal(text(bytes.subarray(30, 30 + nameLength)), "mimetype");
  assert.equal(text(bytes.subarray(30 + nameLength, 30 + nameLength + 39)),
    "application/vnd.oasis.opendocument.text");

  const entries = unzip(bytes);
  assert.ok(entries["content.xml"]);
  assert.ok(entries["styles.xml"]);
  assert.ok(entries["META-INF/manifest.xml"]);
  assert.ok(entries["Pictures/image1.png"]);
  assert.match(text(entries["META-INF/manifest.xml"]), /Pictures\/image1\.png/);

  const parsed = Odf.readText({ content: text(entries["content.xml"]),
    styles: text(entries["styles.xml"]), media: mediaOf(entries) });
  assert.ok(parsed.blocks >= 7);
  assert.match(parsed.html, /bold/);
  assert.match(parsed.html, /<table/);
  assert.match(parsed.html, /data:image\/png;base64,/);
  assert.match(parsed.html, /https:\/\/example\.com/);
});

test("flat ODT is one XML document the ODF reader opens", () => {
  const flat = W.fodt({ title: "Report", html: HTML });
  assert.match(flat, /^<\?xml/);
  assert.match(flat, /office:mimetype="application\/vnd\.oasis\.opendocument\.text"/);
  assert.match(flat, /office:binary-data/, "flat pictures travel inside the XML");
  const parsed = Odf.readText({ content: flat, styles: flat, media: {} });
  assert.ok(parsed.blocks >= 7);
  assert.match(parsed.html, /bold/);
});

test("RTF keeps text, runs, lists, tables and pictures", () => {
  const rtf = W.rtf({ title: "Report", html: HTML });
  assert.match(rtf, /^\{\\rtf1/);
  assert.match(rtf, /\\b /);
  assert.match(rtf, /\\i /);
  assert.match(rtf, /\\pict/);
  assert.match(rtf, /HYPERLINK "https:\/\/example\.com"/);
  const html = Rtf.toHtml(rtf);
  assert.match(html, /bold/);
  assert.match(html, /italic/);
  assert.match(html, /A dot/);
});

test("EPUB has a container, package, nav and one chapter with its picture", () => {
  const entries = unzip(W.epub({ title: "Report", html: HTML }));
  assert.equal(text(entries["mimetype"]), "application/epub+zip");
  assert.match(text(entries["META-INF/container.xml"]), /OEBPS\/content\.opf/);
  assert.match(text(entries["OEBPS/content.opf"]), /<dc:title>Report<\/dc:title>/);
  assert.ok(entries["OEBPS/nav.xhtml"]);
  assert.ok(entries["OEBPS/images/image1.png"]);
  const parsed = Epub.read(entries);
  assert.equal(parsed.title, "Report");
  assert.equal(parsed.chapters.length, 1);
  assert.equal(parsed.images, 1);
  assert.match(parsed.chapters[0].html, /<strong>bold<\/strong>/);
});

test("ODS keeps tabs, values, formulas, styles, merges and column widths", () => {
  const entries = unzip(W.ods(BOOK));
  const content = text(entries["content.xml"]);
  assert.match(content, /table:formula="of:=SUM\(\[\.B2:\.B2\]\)\*2"/);
  assert.match(content, /office:value-type="percentage"/);
  assert.match(content, /table:number-columns-spanned="2"/);
  assert.match(content, /style:column-width="4.76cm"/);
  const parsed = Odf.readSheet({ content: content, styles: content, media: {} });
  assert.equal(parsed.tabs.length, 1);
  assert.equal(parsed.tabs[0].cells.A2, "Alpha");
  assert.equal(parsed.tabs[0].cells.B3, "=SUM(B2:B2)*2");
  assert.deepEqual(parsed.tabs[0].merges, [{ r1: 0, c1: 0, r2: 0, c2: 1 }]);
});

test("flat ODS is one XML document the ODF reader opens", () => {
  const flat = W.fods(BOOK);
  assert.match(flat, /office:mimetype="application\/vnd\.oasis\.opendocument\.spreadsheet"/);
  const parsed = Odf.readSheet({ content: flat, styles: flat });
  assert.equal(parsed.tabs[0].cells.B2, "7");
  assert.equal(parsed.tabs[0].cells.B3, "=SUM(B2:B2)*2");
});

test("ODP keeps slides, rich text, notes, pictures and tables", () => {
  const entries = unzip(W.odp(DECK, { theme: THEME, accent: DECK.accent }));
  const content = text(entries["content.xml"]);
  assert.match(content, /office:mimetype|draw:page/);
  assert.match(content, /presentation:class="title"/);
  assert.match(content, /presentation:notes/);
  assert.ok(entries["Pictures/image1.png"]);
  const parsed = Odf.readDeck({ content: content, styles: text(entries["styles.xml"]),
    media: mediaOf(entries) });
  assert.equal(parsed.slides.length, 2);
  assert.equal(parsed.slides[0].title, "Opening slide");
  assert.equal(parsed.slides[0].notes, "Speaker note");
  assert.equal(parsed.slides[0].images.length, 1);
  assert.equal(parsed.slides[1].tables.length, 1);
  assert.equal(parsed.slides[1].tables[0].cells[0][1], "Total");
});

test("flat ODP is one XML document the ODF reader opens", () => {
  const flat = W.fodp(DECK, { theme: THEME });
  assert.match(flat, /office:mimetype="application\/vnd\.oasis\.opendocument\.presentation"/);
  const parsed = Odf.readDeck({ content: flat, styles: flat, media: {} });
  assert.equal(parsed.slides.length, 2);
  assert.equal(parsed.slides[0].title, "Opening slide");
});

test("Word 97 output is a compound file with a readable text table", () => {
  const bytes = W.doc({ title: "Report", html: HTML });
  const file = Cfb.parse(bytes);
  assert.deepEqual(file.names().sort(), ["1Table", "Data", "WordDocument"]);
  const entries = Doc.readContainer(bytes);
  const parsed = Doc.read(entries);
  assert.ok(parsed.paragraphs >= 7);
  assert.match(parsed.html, /Quarterly report/);
  assert.match(parsed.html, /Alpha[\s\S]*7/);
});

test("Excel 97 output is a compound workbook with values, formulas and merges", () => {
  const bytes = W.xls(BOOK);
  const file = Cfb.parse(bytes);
  assert.deepEqual(file.names(), ["Workbook"]);
  const sheets = Xls.read(bytes);
  assert.equal(sheets.length, 1);
  assert.equal(sheets[0].name, "Budget");
  assert.equal(sheets[0].cells.A2, "Alpha");
  assert.equal(sheets[0].cells.B2, "7");
  assert.equal(sheets[0].cells.B3, "=SUM(B2:B2)*2", "the formula survives, not only its cache");
  assert.equal(sheets[0].cells.E2, '=COUNTIF(B2:B3,">7")', "COUNTIF has a BIFF function id");
  assert.deepEqual(sheets[0].merges, ["A1:B1"]);
  assert.ok(W.biffFormula("=SUM(B2:B2)*2").length > 0);
  assert.equal(W.biffFormula("=A1:unknowable("), null);
});

test("an imported document exports to every other document format", () => {
  const entries = fixture("sample.odt");
  const parsed = Odf.readText({ content: text(entries["content.xml"]),
    styles: text(entries["styles.xml"]), media: mediaOf(entries) });
  assert.ok(parsed.html.length > 20);

  const rtf = W.rtf({ title: "Imported ODT", html: parsed.html });
  assert.match(Rtf.toHtml(rtf), /Sample ODT|Imported|Report|chapter|text/i);

  const doc = Doc.read(Doc.readContainer(W.doc({ title: "Imported ODT", html: parsed.html })));
  assert.ok(doc.paragraphs > 0);

  const epub = Epub.read(unzip(W.epub({ title: "Imported ODT", html: parsed.html })));
  assert.equal(epub.chapters.length, 1);

  const odt = Odf.readText({ content: (() => {
    const out = unzip(W.odt({ title: "Imported ODT", html: parsed.html }));
    return text(out["content.xml"]);
  })(), styles: (() => {
    const out = unzip(W.odt({ title: "Imported ODT", html: parsed.html }));
    return text(out["styles.xml"]);
  })(), media: {} });
  assert.ok(odt.blocks > 0);
});

test("an imported workbook exports to ODS, flat ODS and XLS", () => {
  const entries = fixture("sample.ods");
  const parsed = Odf.readSheet({ content: text(entries["content.xml"]),
    styles: text(entries["styles.xml"]), media: mediaOf(entries) });
  const book = { tabs: parsed.tabs, rows: parsed.rows, cols: parsed.cols };

  const ods = Odf.readSheet({ content: (() => {
    const out = unzip(W.ods(book));
    return text(out["content.xml"]);
  })(), styles: "{}" });
  assert.equal(ods.tabs.length, parsed.tabs.length);

  const flat = Odf.readSheet({ content: W.fods(book), styles: W.fods(book) });
  assert.equal(flat.tabs.length, parsed.tabs.length);

  const xls = Xls.read(W.xls(book));
  assert.equal(xls.length, parsed.tabs.length);
  assert.equal(xls[0].name, parsed.tabs[0].name);
});

test("an imported deck exports to ODP and flat ODP", () => {
  const entries = fixture("sample.odp");
  const parsed = Odf.readDeck({ content: text(entries["content.xml"]),
    styles: text(entries["styles.xml"]), media: mediaOf(entries) });
  assert.ok(parsed.slides.length > 0);

  const bytes = W.odp({ slides: parsed.slides }, { theme: THEME, accent: "#f2c35b" });
  const out = unzip(bytes);
  const back = Odf.readDeck({ content: text(out["content.xml"]),
    styles: text(out["styles.xml"]), media: mediaOf(out) });
  assert.equal(back.slides.length, parsed.slides.length);

  const flat = W.fodp({ slides: parsed.slides }, { theme: THEME });
  const flatDeck = Odf.readDeck({ content: flat, styles: flat, media: {} });
  assert.equal(flatDeck.slides.length, parsed.slides.length);
});

test("a PDF-imported page keeps positioned text in ODP", () => {
  const deck = { accent: "#c43e1c", slides: [{ title: "", body: "", images: [], tables: [],
    texts: [{ x: 10, y: 20, w: 30, h: 5, html: "<b>Line</b>", text: "Line", size: 2,
      color: "#112233", align: "left", bold: true, italic: false, kind: "text" }] }] };
  const xml = text(unzip(W.odp(deck, { theme: THEME }))["content.xml"]);
  assert.match(xml, /svg:x="2\.54cm"/);
  assert.match(xml, /svg:y="2\.86cm"/);
  assert.match(xml, /fo:font-size="8\.10pt"/);
  assert.match(xml, /fo:color="#112233"/);
  assert.match(xml, /Line/);
  assert.doesNotMatch(xml, /presentation:class="title"/);
});

test("Word 97 export preserves editable runs, tables and embedded pictures", () => {
  const parsed = Doc.read(Doc.readContainer(W.doc({ title: "Rich export", html: HTML })));
  assert.match(parsed.html, /<b>bold<\/b>/);
  assert.match(parsed.html, /<i>italic<\/i>/);
  assert.match(parsed.html, /<table/);
  assert.match(parsed.html, /data:image\/png;base64,/);
});

test("native PPT and PPS contain ordered editable slides and real picture streams", () => {
  const Ppt = require("../js/formats/ppt.js");
  for(const ext of ["ppt", "pps"]){
    const bytes = W[ext](DECK, { theme: THEME });
    const file = Cfb.parse(bytes);
    assert.ok(file.names().includes("PowerPoint Document"));
    assert.ok(file.names().includes("Current User"));
    assert.ok(file.names().includes("Pictures"));
    const streams = {};
    file.names().forEach(name => { streams[name] = file.stream(name); });
    const deck = Ppt.read(streams);
    assert.equal(deck.slides.length, 2);
    assert.match(deck.slides[0].title, /Opening/);
    assert.match(deck.slides[1].body, /Item/);
  }
});

test("large compound exports allocate DIFAT sectors and align following streams", () => {
  const bytes = new Uint8Array(8 * 1024 * 1024 + 3);
  bytes[bytes.length - 1] = 73;
  const output = W.cfb([{ name: "Large", data: bytes }, { name: "Next", data: new Uint8Array([3, 7]) }]);
  const header = new DataView(output.buffer, output.byteOffset, output.byteLength);
  assert.ok(header.getUint32(44, true) > 109);
  assert.ok(header.getUint32(72, true) > 0);
  const file = Cfb.parse(output);
  assert.equal(file.stream("Large").length, bytes.length);
  assert.equal(file.stream("Large").at(-1), 73);
  assert.equal(file.stream("Next")[1], 7);
});

test("legacy export reports presentation features that cannot round-trip", () => {
  const report = W.legacyDeckReport({ transition: "fade", slides: [{
    notes: "Speaker notes", builds: { title: "fade" }, tables: [{ cells: [["A"]] }]
  }] });
  assert.deepEqual(report, { tables: 1, builds: 1, transitions: 1, notes: 1 });
});

test("sparse ODS and flat ODS retain the last Excel cell without expanding empty rectangles", () => {
  const book = { freeze: true, freezeCol: true, tabs: [{ name: "Sparse", cells: {
    A1: "start", XFD1048576: "edge", C10: 0, D10: "TRUE", E10: "FALSE"
  }, style: { XFC1048575: { b: 1 } }, heights: { 1048575: 32 }, widths: { 16383: 180 } }] };
  const entries = unzip(W.ods(book));
  const zipped = text(entries["content.xml"]), flat = W.fods(book);
  for(const xml of [zipped, flat]){
    assert.ok(xml.length < 15000, "sparse XML stays small at full Excel dimensions");
    let row = 0, found = {};
    for(const match of xml.matchAll(/<table:table-row\b([^>]*)>([\s\S]*?)<\/table:table-row>/g)){
      let col = 0;
      for(const cell of match[2].matchAll(/<table:(?:table-cell|covered-table-cell)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/table:table-cell>)/g)){
        const value = /<text:p>([^<]*)<\/text:p>/.exec(cell[2] || "");
        if(value && value[1]) found[value[1]] = [row, col];
        col += Number((/table:number-columns-repeated="(\d+)"/.exec(cell[1]) || [0, 1])[1]);
      }
      assert.equal(col, 16384, "each repeated row still represents exactly the sheet width");
      row += Number((/table:number-rows-repeated="(\d+)"/.exec(match[1]) || [0, 1])[1]);
    }
    assert.equal(row, 1048576);
    assert.deepEqual(found.edge, [1048575, 16383]);
    assert.deepEqual(found.start, [0, 0]);
    assert.deepEqual(found["0"], [9, 2]);
    assert.match(xml, /office:boolean-value="true"/);
    assert.match(xml, /office:boolean-value="false"/);
    assert.match(xml, /style:row-height="0\.85cm"/);
    assert.match(xml, /style:column-width="4\.76cm"/);
  }
  const settings = text(entries["settings.xml"]);
  for(const xml of [settings, flat]){
    assert.match(xml, /config:name="HorizontalSplitMode" config:type="short">2</);
    assert.match(xml, /config:name="VerticalSplitMode" config:type="short">2</);
  }
});

test("sparse ODS preserves empty merge coverage and metadata-only extents", () => {
  const book = { tabs: [{ name: "Merge", cells: { B3: "joined" }, style: { F7: { i: 1 } },
    merges: [{ r1: 2, c1: 1, r2: 4, c2: 3 }], heights: { 8: 24 }, widths: { 8: 150 } }] };
  const flat = W.fods(book);
  assert.match(flat, /number-columns-spanned="3" table:number-rows-spanned="3"/);
  assert.match(flat, /table:covered-table-cell table:number-columns-repeated="3"/);
  assert.match(flat, /table:table-row table:number-rows-repeated="2"><table:table-cell\/><table:covered-table-cell/);
  assert.match(flat, /table:table-row table:number-rows-repeated="2"/);
  assert.match(flat, /table:table-cell\/><table:table-cell table:number-columns-spanned="3"[\s\S]*?<text:p>joined<\/text:p>/);
  assert.match(flat, /table:number-columns-repeated="5"\/><table:table-cell table:style-name="ce1"/);
  assert.match(flat, /fo:font-style="italic"/);
  assert.match(flat, /style:row-height="0\.64cm"/);
  assert.match(flat, /style:column-width="3\.97cm"/);
  assert.throws(() => W.fods({ tabs: [{ cells: {}, merges: [
    { r1: 0, c1: 0, r2: 2, c2: 2 }, { r1: 1, c1: 1, r2: 3, c2: 3 }
  ] }] }), /Overlapping/);
});

test("XLS rejects coordinates and references outside BIFF8 instead of wrapping", () => {
  for(const tab of [
    { cells: { A65537: "outside" } }, { cells: { IW1: "outside" } },
    { style: { A65537: { b: 1 } } }, { style: { IW1: { b: 1 } } },
    { merges: [{ r1: 0, c1: 0, r2: 65536, c2: 0 }] },
    { merges: [{ r1: 0, c1: 0, r2: 0, c2: 256 }] },
    { heights: { 65536: 20 } }, { widths: { 256: 100 } },
    { cells: { A1: "=A65537" } }, { cells: { A1: "=SUM(IV1:IW1)" } }
  ]) assert.throws(() => W.xls({ tabs: [tab] }), /65,536 rows and 256 columns/);
  for(const tab of [{ cells: { A0: "bad" } }, { heights: { "0x10": 20 } },
    { merges: [{ r1: 3, c1: 0, r2: 2, c2: 0 }] }]){
    assert.throws(() => W.xls({ tabs: [tab] }), /invalid/);
  }
  assert.ok(W.xls({ tabs: [{ cells: { IV65536: 0 }, style: { IV65536: { b: 1 } },
    heights: { 65535: 22 }, widths: { 255: 120 } }] }).length < 10000);
});

test("XLS retains styled blank cells and splits large merge lists into valid records", () => {
  const merges = Array.from({ length: 1100 }, (_, row) => ({ r1: row, c1: 0, r2: row, c2: 1 }));
  const bytes = W.xls({ tabs: [{ name: "Blanks", cells: { A1: 0 }, style: { C4: { b: 1 } }, merges }] });
  const stream = Cfb.parse(bytes).stream("Workbook"), view = new DataView(stream.buffer, stream.byteOffset, stream.byteLength);
  let at = 0, mergeCount = 0, styledBlank = false, numericZero = false;
  while(at + 4 <= stream.length){
    const type = view.getUint16(at, true), size = view.getUint16(at + 2, true);
    assert.ok(size <= 8224, "BIFF records fit their standard maximum");
    if(type === 0x00e5) mergeCount += view.getUint16(at + 4, true);
    if(type === 0x0201 && view.getUint16(at + 4, true) === 3 && view.getUint16(at + 6, true) === 2) styledBlank = true;
    if(type === 0x0203 && view.getFloat64(at + 10, true) === 0) numericZero = true;
    at += size + 4;
  }
  assert.equal(mergeCount, 1100);
  assert.ok(styledBlank);
  assert.ok(numericZero);
});

test("positioned ODP text keeps rotation without adding a gold accent bar", () => {
  const xml = W.fodp({ slides: [{ texts: [{ text: "Rotated", x: 10, y: 20, w: 25, h: 10, rotate: 15 }] }] });
  assert.match(xml, /draw:transform="rotate \(-0\.261799/);
  assert.doesNotMatch(xml, /draw:style-name="grBar"/);
});
