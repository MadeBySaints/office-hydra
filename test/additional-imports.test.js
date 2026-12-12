"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const zlib = require("node:zlib");
const Abw = require("../js/formats/abw.js");
const Dif = require("../js/formats/dif.js");
const Vsdx = require("../js/formats/vsdx.js");
const Odf = require("../js/formats/odf.js");
const Legacy = require("../js/formats/legacy-sheets.js");

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const awml = body => '<?xml version="1.0"?><abiword xmlns="http://www.abisource.com/awml.dtd" xmlns:xlink="http://www.w3.org/1999/xlink">' + body + "</abiword>";

test("AbiWord imports headings, inherited styles, links and character formatting", () => {
  const xml = awml('<styles><s name="Base" props="font-weight:bold;color:123456"/>' +
    '<s name="Heading 2" basedon="Base" props="text-align:center"/></styles>' +
    '<lists><l id="7" type="3" start-value="2"/></lists><section><p style="Heading 2">A heading</p><p><c props="font-style:italic;text-decoration:underline">Emphasis</c>' +
    '<a xlink:href="https://example.com">safe</a><a xlink:href="javascript:alert(1)">unsafe</a></p>' +
    '<p listid="7">Second</p><p listid="7">Third</p></section>');
  const result = Abw.read(xml);
  assert.match(result.html, /<h2[^>]*font-weight:bold[^>]*text-align:center[^>]*>A heading<\/h2>/);
  assert.match(result.html, /<u><i>Emphasis<\/i><\/u>/);
  assert.match(result.html, /href="https:\/\/example.com"/);
  assert.doesNotMatch(result.html, /javascript:/);
  assert.match(result.html, /<ol type="i" start="2"><li>Second<\/li><li>Third<\/li><\/ol>/);
});

test("AbiWord imports nested tables and attachment-based row and column spans", () => {
  const xml = awml('<section><table><cell props="top-attach:0;bot-attach:2;left-attach:0;right-attach:1"><p>Left</p></cell>' +
    '<cell props="top-attach:0;bot-attach:1;left-attach:1;right-attach:3"><p>Wide</p><table>' +
    '<cell props="top-attach:0;bot-attach:1;left-attach:0;right-attach:1"><p>Nested</p></cell></table></cell>' +
    '<cell props="top-attach:1;bot-attach:2;left-attach:1;right-attach:2"><p>Last</p></cell></table></section>');
  const result = Abw.read(xml);
  assert.match(result.html, /rowspan="2"/);
  assert.match(result.html, /colspan="2"/);
  assert.equal((result.html.match(/<table>/g) || []).length, 2);
  assert.ok(result.html.indexOf("Wide") < result.html.indexOf("Last"));
});

test("AbiWord pictures come only from supported embedded data within the image budget", () => {
  const result = Abw.read(awml('<section><p><image dataid="dot" props="width:1in;height:1in"/>' +
    '<image dataid="missing" xlink:href="https://example.com/pixel"/></p></section>' +
    '<data><d name="dot" mime-type="image/png" base64="yes"><![CDATA[' + PNG + ']]></d></data>'));
  assert.match(result.html, /data:image\/png;base64,/);
  assert.match(result.html, /width="96" height="96"/);
  assert.doesNotMatch(result.html, /https:\/\/example.com/);
  assert.equal(result.skipped, 1);
});

test("AbiWord does not resolve document entities or copy arbitrary style properties", () => {
  const xml = '<!DOCTYPE abiword [<!ENTITY secret SYSTEM "file:///etc/passwd">]>' +
    awml('<section><p props="background-image:url(https://example.com);color:expression(alert(1))">&secret;&lt;script&gt;</p></section>');
  const parsed = Abw.read(xml);
  assert.match(parsed.html, /&amp;secret;/);
  assert.doesNotMatch(parsed.html, /file:\/\/\/etc|url\(|expression\(|<script>/);
});

test("ZABW uses bounded gzip expansion and reads the same AWML", async () => {
  const xml = awml('<section><p>Compressed document</p></section>');
  const unpacked = await Abw.unpack(zlib.gzipSync(xml));
  assert.equal(unpacked, xml);
  assert.match(Abw.read(unpacked).html, /Compressed document/);
});

test("AbiWord rejects unrelated XML and deeply nested content", () => {
  assert.throws(() => Abw.read("<html><p>No</p></html>"), /not an AbiWord/);
  assert.throws(() => Abw.read(awml("<section>" + "<p>".repeat(90) + "x" + "</p>".repeat(90) + "</section>")), /nested too deeply/);
});

test("LibreOffice-produced DIF preserves strings, quoted quotes and numeric values", () => {
  // LibreOffice 26.8: --headless --convert-to dif compat-values.csv
  const result = Dif.read(fs.readFileSync(path.join(__dirname, "fixtures", "compat-values.dif"), "utf8"));
  const cells = result.tabs[0].cells;
  assert.equal(cells.A1, "Label");
  assert.equal(cells.A2, 'Quoted "word"');
  assert.equal(cells.B2, "21");
  assert.equal(cells.B3, "-0.125");
  assert.equal(cells.C2, "TRUE");
  assert.equal(result.skipped, 0);
});

test("DIF preserves booleans and distinguishes error markers from zero", () => {
  const header = 'TABLE\n0,1\n"Values"\nVECTORS\n0,4\n""\nTUPLES\n0,1\n""\nDATA\n0,0\n""\n';
  const parsed = Dif.read(header + '-1,0\nBOT\n0,1\nTRUE\n0,0\nFALSE\n0,0\nNA\n0,0\nERROR\n-1,0\nEOD\n');
  assert.deepEqual(parsed.tabs[0].cells, { A1: "TRUE", B1: "FALSE", C1: "#N/A", D1: "#VALUE!" });
  assert.equal(parsed.errors, 2);
});

test("DIF refuses malformed/truncated records rather than importing a patch or arbitrary text", () => {
  assert.throws(() => Dif.read("--- a/file\n+++ b/file\n@@ -1 +1 @@"), /DIF/);
  const fixture = fs.readFileSync(path.join(__dirname, "fixtures", "compat-values.dif"), "utf8")
    .replace(/\r\n?/g, "\n");
  for(const newline of ["\n", "\r\n"]){
    const valid = fixture.replace(/\n/g, newline);
    const truncated = valid.replace(/-1,0\r?\nEOD(?:\r?\n)?$/, "");
    assert.notEqual(truncated, valid, "the mutation must remove the end marker");
    assert.throws(() => Dif.read(truncated), /end-of-data/);
    assert.throws(() => Dif.read(valid.replace('"Label"', "Label")), /not quoted/);
  }
});

function context(parts){
  const entries = {};
  for(const [name, value] of Object.entries(parts)) entries[name] = new TextEncoder().encode(value);
  return { entries, entryText(name){ return entries[name] ? new TextDecoder().decode(entries[name]) : ""; },
    dataUrl(name){ return "data:image/png;base64," + Buffer.from(entries[name]).toString("base64"); } };
}
const cell = (name, value) => '<Cell N="' + name + '" V="' + value + '"/>';
const rectangle = '<Section N="Geometry" IX="0"><Row T="RelMoveTo" IX="1">' + cell("X", 0) + cell("Y", 0) + '</Row>' +
  [[1, 0], [1, 1], [0, 1], [0, 0]].map((point, i) => '<Row T="RelLineTo" IX="' + (i + 2) + '">' + cell("X", point[0]) + cell("Y", point[1]) + "</Row>").join("") + "</Section>";

function visio(pageContent, extra){
  return context(Object.assign({
    "visio/pages/pages.xml": '<Pages xmlns:r="urn:rels"><Page ID="0" Name="Page One"><PageSheet>' +
      cell("PageWidth", 16) + cell("PageHeight", 9) + '</PageSheet><Rel r:id="page"/></Page></Pages>',
    "visio/pages/_rels/pages.xml.rels": '<Relationships><Relationship Id="page" Target="page1.xml"/></Relationships>',
    "visio/pages/page1.xml": '<PageContents><Shapes>' + pageContent + "</Shapes></PageContents>"
  }, extra || {}));
}

test("VSDX keeps positioned shape text and native basic paths", () => {
  const parsed = Vsdx.read(visio('<Shape ID="1">' + cell("PinX", 4) + cell("PinY", 6) + cell("Width", 4) + cell("Height", 2) +
    cell("FillForegnd", "#ff0000") + rectangle + '<Text>A &amp; B</Text></Shape>'));
  assert.equal(parsed.slides.length, 1);
  assert.equal(parsed.texts, 1);
  assert.equal(parsed.vectors, 1);
  const box = parsed.slides[0].texts[0];
  assert.equal(box.text, "A & B");
  assert.equal(box.x, 12.5);
  assert.ok(Math.abs(box.y - 22.222222) < 0.01);
  const svg = decodeURIComponent(parsed.slides[0].images[0].src.split(",").slice(1).join(","));
  assert.match(svg, /fill="#ff0000"/);
  assert.match(svg, /M0 0 L4 0 L4 2 L0 2 L0 0/);
  assert.match(svg, /matrix\(1 0 0 1 2 5\)/);
  assert.doesNotMatch(svg, /<script|(?:href|src)=["\']https?:\/\//);
});

test("VSDX preserves page-list order rather than sorting page filenames", () => {
  const ctx = visio('<Shape ID="1">' + cell("Width", 2) + cell("Height", 1) + '<Text>First</Text></Shape>');
  ctx.entries["visio/pages/pages.xml"] = new TextEncoder().encode('<Pages xmlns:r="urn:rels">' +
    '<Page Name="Second"><PageSheet>' + cell("PageWidth", 16) + cell("PageHeight", 9) + '</PageSheet><Rel r:id="b"/></Page>' +
    '<Page Name="First"><PageSheet>' + cell("PageWidth", 16) + cell("PageHeight", 9) + '</PageSheet><Rel r:id="page"/></Page></Pages>');
  ctx.entries["visio/pages/_rels/pages.xml.rels"] = new TextEncoder().encode('<Relationships><Relationship Id="page" Target="page1.xml"/><Relationship Id="b" Target="page2.xml"/></Relationships>');
  ctx.entries["visio/pages/page2.xml"] = new TextEncoder().encode('<PageContents><Shapes><Shape ID="2">' + cell("Width", 2) + cell("Height", 1) + '<Text>Second</Text></Shape></Shapes></PageContents>');
  assert.deepEqual(Vsdx.read(ctx).slides.map(page => page.body), ["Second", "First"]);
});

test("VSDX reads masters and cached cell overrides without evaluating formulas", () => {
  const parsed = Vsdx.read(visio('<Shape ID="7" Master="5">' + cell("PinX", 4) + cell("PinY", 4) + '<Text>Instance</Text></Shape>', {
    "visio/masters/masters.xml": '<Masters xmlns:r="urn:rels"><Master ID="5"><Rel r:id="m"/></Master></Masters>',
    "visio/masters/_rels/masters.xml.rels": '<Relationships><Relationship Id="m" Target="master1.xml"/></Relationships>',
    "visio/masters/master1.xml": '<MasterContents><Shapes><Shape ID="3">' + cell("Width", 2) + cell("Height", 1) +
      cell("FillForegnd", "#abcdef") + rectangle + '<Text>Master label</Text></Shape></Shapes></MasterContents>'
  }));
  assert.equal(parsed.vectors, 1);
  assert.equal(parsed.slides[0].body, "Instance");
  assert.equal(parsed.slides[0].texts[0].w, 12.5);
});

test("VSDX transforms grouped shapes and keeps text separate from the SVG layer", () => {
  const parsed = Vsdx.read(visio('<Shape ID="1" Type="Group">' + cell("PinX", 8) + cell("PinY", 4.5) + cell("Width", 4) + cell("Height", 2) +
    '<Shapes><Shape ID="2">' + cell("PinX", 1) + cell("PinY", 1) + cell("Width", 2) + cell("Height", 1) + rectangle +
    '<Text>Inside group</Text></Shape></Shapes></Shape>'));
  assert.equal(parsed.slides[0].texts[0].x, 37.5);
  assert.equal(parsed.slides[0].texts[0].html, "Inside group");
  assert.equal(parsed.vectors, 1);
});

test("VSDX rejects external package relationships and counts unsupported geometry", () => {
  assert.equal(Vsdx.resolve("visio/pages/page1.xml", "../../../outside.xml"), "");
  assert.equal(Vsdx.resolve("visio/pages/page1.xml", "https://example.com/shape"), "");
  const parsed = Vsdx.read(visio('<Shape ID="1">' + cell("Width", 2) + cell("Height", 1) +
    '<Section N="Geometry"><Row T="NURBSTo" IX="1"/></Section><Text>Still readable</Text></Shape>'));
  assert.equal(parsed.vectors, 0);
  assert.equal(parsed.skipped, 1);
  assert.equal(parsed.slides[0].body, "Still readable");
  const external = visio('');
  external.entries["visio/pages/_rels/pages.xml.rels"] = new TextEncoder().encode('<Relationships><Relationship Id="page" Target="https://example.com/page.xml" TargetMode="External"/></Relationships>');
  assert.throws(() => Vsdx.read(external), /outside its package/);
});

test("all new formats register with the unified picker in browser mode", () => {
  const registered = [];
  const App = { odf: Odf, formats: { legacySheets: Legacy }, importers: { register(item){ registered.push(item); } } };
  const sandbox = { window: { App }, TextDecoder, TextEncoder, Blob, DecompressionStream, console };
  for(const file of ["abw.js", "dif.js", "vsdx.js"]){
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../js/formats", file), "utf8"), sandbox, { filename: file });
  }
  assert.deepEqual(registered.map(item => item.id), ["abiword", "dif", "visio-vsdx"]);
  assert.deepEqual(Array.from(registered[0].exts), ["abw", "zabw"]);
  assert.equal(registered[1].app, "sheets");
  assert.equal(registered[2].app, "slides");
});
