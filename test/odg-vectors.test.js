"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const Odg = require("../js/formats/odg.js");

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const NS = 'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" ' +
  'xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" ' +
  'xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"';
const drawing = (shapes, styles) => '<office:document-content ' + NS + '><office:automatic-styles>' + (styles || "") +
  '</office:automatic-styles><office:body><office:drawing><draw:page>' + shapes + '</draw:page></office:drawing></office:body></office:document-content>';
const rect = extra => '<draw:rect svg:x="1cm" svg:y="2cm" svg:width="3cm" svg:height="2cm" ' + (extra || "") + '/>';
function read(content, styles, media){
  const entries = { "content.xml": content, "styles.xml": styles || "" };
  return Odg.read({ entries, entryText: key => entries[key] || "", names: () => Object.keys(media || {}), dataUrl: key => media[key] });
}
function svg(result, index){
  const image = result.slides[index || 0].images.find(im => im.id.startsWith("odg-vectors-"));
  return image ? Buffer.from(image.src.split(",")[1], "base64").toString("utf8") : "";
}
function fixture(){
  const bytes = fs.readFileSync(path.join(__dirname, "fixtures/vector-shapes.odg"));
  const end = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(end >= 0);
  const entries = {};
  let at = bytes.readUInt32LE(end + 16);
  for(let i = 0; i < bytes.readUInt16LE(end + 10); i++){
    assert.equal(bytes.readUInt32LE(at), 0x02014b50);
    const method = bytes.readUInt16LE(at + 10), size = bytes.readUInt32LE(at + 20);
    const nameLength = bytes.readUInt16LE(at + 28), extra = bytes.readUInt16LE(at + 30), comment = bytes.readUInt16LE(at + 32);
    const local = bytes.readUInt32LE(at + 42);
    const name = bytes.subarray(at + 46, at + 46 + nameLength).toString("utf8");
    const dataAt = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
    const data = bytes.subarray(dataAt, dataAt + size);
    entries[name] = (method === 8 ? zlib.inflateRawSync(data) : data).toString("utf8");
    at += 46 + nameLength + extra + comment;
  }
  return entries;
}

test("LibreOffice's native ODG fixture retains all ten basic vectors and editable real shape text", () => {
  // Reproduce with a disposable profile:
  // soffice --headless --convert-to odg --outdir /tmp test/fixtures/vector-shapes.fodg
  const entries = fixture();
  assert.match(entries["meta.xml"], /LibreOffice/);
  const result = read(entries["content.xml"], entries["styles.xml"]);
  assert.equal(result.vectors, 10);
  assert.equal(result.shapes, 0);
  assert.equal(result.vectorWarnings, 0);
  assert.equal(result.slides[0].title, "Independent LibreOffice vector fixture");
  assert.equal(result.slides[0].body, "Editable rectangle text");
  const out = svg(result);
  for(const tag of ["rect", "ellipse", "line", "polygon", "polyline", "path"]) assert.match(out, new RegExp("<" + tag + " "));
  assert.match(out, /fill="#3874cb" stroke="#123456"/);
  assert.match(out, /stroke="#dc3912"/);
  assert.doesNotMatch(out, /Editable rectangle text|<text|<foreignObject|href=|url\(/);
});

test("ODF rotation, skew and matrix units match independent LibreOffice exported corners", () => {
  const content = fs.readFileSync(path.join(__dirname, "fixtures/vector-shapes.fodg"), "utf8");
  const result = read(content);
  const out = svg(result);
  assert.equal(result.vectors, 10);
  // LibreOffice's SVG puts the rotated rectangle's origin at (12000,9000)
  // in 1/100 mm, with its top-right corner at (14598,7500).
  assert.match(out, /matrix\(0\.866025 -0\.5 0\.5 0\.866025 453\.543307 340\.15748\)/);
  assert.match(out, /matrix\(1 0 -0\.309336 1 566\.929134 188\.976378\)/);
  // matrix(...1500 500) means 1.5 cm,0.5 cm, not 1500 px,500 px.
  assert.match(out, /matrix\(1 0 0 1 56\.692913 18\.897638\)/);
});

test("signed points and nonzero viewBox origins map to physical shape coordinates", () => {
  const result = read(drawing('<draw:polygon svg:x="-1cm" svg:y="2cm" svg:width="4cm" svg:height="2cm" ' +
    'svg:viewBox="-10 -20 400 200" draw:points="-10,-20 390,-20 190,180"/>' +
    '<draw:path svg:width="1in" svg:height="1in" svg:viewBox="0 0 100 100" svg:d="M0 0h100v100H0z"/>'));
  assert.equal(result.vectors, 2);
  assert.equal(result.shapes, 0);
  assert.match(svg(result), /points="-10 -20 390 -20 190 180"/);
  assert.match(svg(result), /matrix\(0\.377953 0 0 0\.377953 -34\.015748 83\.149606\)/);
  assert.match(svg(result), /d="M 0 0 h 100 v 100 H 0 z"/);
});

test("circle center/radius and ellipse center/radii are native ODF geometry", () => {
  const result = read(drawing('<draw:circle svg:cx="2cm" svg:cy="3cm" svg:r="1cm"/>' +
    '<draw:ellipse svg:cx="5cm" svg:cy="6cm" svg:rx="2cm" svg:ry="1cm"/>'));
  assert.equal(result.vectors, 2);
  assert.match(svg(result), /cx="75\.590551" cy="113\.385827" rx="37\.795276" ry="37\.795276"/);
  assert.match(svg(result), /cx="188\.976378" cy="226\.771654" rx="75\.590551" ry="37\.795276"/);
});

test("graphic style inheritance, automatic overrides, opacity and native dash definitions survive", () => {
  const styles = '<office:document-styles><office:styles>' +
    '<draw:stroke-dash draw:name="Dash" draw:style="rect" draw:dots1="2" draw:dots1-length="0.1cm" draw:distance="0.05cm"/>' +
    '<style:style style:name="Parent" style:family="graphic"><style:graphic-properties draw:fill="solid" draw:fill-color="#123456" ' +
    'draw:stroke="dash" draw:stroke-dash="Dash" svg:stroke-color="#abcdef" svg:stroke-width="0.02cm" ' +
    'draw:opacity="25%" svg:stroke-opacity="75%" draw:stroke-linejoin="round" svg:stroke-linecap="butt"/></style:style>' +
    '</office:styles></office:document-styles>';
  const automatic = '<style:style style:name="Child" style:family="graphic" style:parent-style-name="Parent">' +
    '<style:graphic-properties draw:fill-color="#ff0000"/></style:style>';
  const result = read(drawing(rect('draw:style-name="Child"'), automatic), styles);
  assert.equal(result.vectorWarnings, 0);
  assert.match(svg(result), /fill="#ff0000" stroke="#abcdef" stroke-width="0\.755906" fill-opacity="0\.25" stroke-opacity="0\.75"/);
  assert.match(svg(result), /stroke-dasharray="3\.779528 1\.889764 3\.779528 1\.889764"/);
});

test("straight connectors use real endpoints; unresolved routes and enhanced shapes are counted", () => {
  const content = drawing('<draw:connector draw:type="line" svg:x1="1cm" svg:y1="2cm" svg:x2="3cm" svg:y2="4cm" svg:d="M1000 2000l2000 2000"/>' +
    '<draw:connector draw:type="standard" svg:x1="1cm" svg:y1="2cm" svg:x2="3cm" svg:y2="4cm"/>' +
    '<draw:custom-shape svg:width="1cm" svg:height="1cm"><draw:enhanced-geometry draw:type="star5" draw:enhanced-path="M ?f0 ?f1"/>' +
    '<text:p>Actual editable star label</text:p></draw:custom-shape>' +
    '<draw:ellipse svg:width="1cm" svg:height="1cm" draw:kind="arc"/>');
  const result = read(content);
  assert.equal(result.vectors, 1);
  assert.equal(result.shapes, 3);
  assert.equal(result.slides[0].title, "Actual editable star label");
  assert.match(svg(result), /<line x1="37\.795276" y1="75\.590551" x2="113\.385827" y2="151\.181102"/);
});

test("unsupported gradient fill is skipped and markers/nonuniform stroke approximation are reported", () => {
  const styles = '<style:style style:name="Gradient" style:family="graphic"><style:graphic-properties draw:fill="gradient"/></style:style>' +
    '<style:style style:name="Arrow" style:family="graphic"><style:graphic-properties draw:marker-end="Arrow"/></style:style>';
  const result = read(drawing(rect('draw:style-name="Gradient"') + rect('draw:style-name="Arrow"') +
    '<draw:path svg:width="2cm" svg:height="1cm" svg:viewBox="0 0 100 100" svg:d="M0 0L100 100"/>', styles));
  assert.equal(result.vectors, 2);
  assert.equal(result.shapes, 1);
  assert.equal(result.vectorWarnings, 2);
});

test("pages and picture geometry share a consistent native aspect ratio", () => {
  const styles = '<office:document-styles><office:automatic-styles><style:page-layout style:name="Portrait">' +
    '<style:page-layout-properties fo:page-width="10cm" fo:page-height="20cm"/></style:page-layout></office:automatic-styles>' +
    '<office:master-styles><style:master-page style:name="Default" style:page-layout-name="Portrait"/></office:master-styles></office:document-styles>';
  const content = drawing(rect() + '<draw:frame svg:x="1cm" svg:y="2cm" svg:width="3cm" svg:height="4cm">' +
    '<draw:image xlink:href="Pictures/dot.png"/></draw:frame>').replace('<draw:page>', '<draw:page draw:master-page-name="Default">');
  const result = read(content, styles, { "Pictures/dot.png": "data:image/png;base64," + PNG });
  const [layer, picture] = result.slides[0].images;
  assert.equal(layer.x, 35.9375);
  assert.equal(layer.y, 0);
  assert.equal(layer.w, 28.125);
  assert.equal(layer.h, 100);
  assert.ok(Math.abs(picture.x - (layer.x + layer.w * 0.1)) < 0.01);
  assert.ok(Math.abs(picture.y - 10) < 0.01);
  assert.ok(Math.abs(picture.w - layer.w * 0.3) < 0.01);
  assert.ok(Math.abs(picture.h - 20) < 0.01);
});

test("safe generated SVG excludes source attributes, external resources, scripts and style expressions", () => {
  const style = '<style:style style:name="Unsafe" style:family="graphic"><style:graphic-properties draw:fill-color="url(https://example.com/x)" ' +
    'svg:stroke-color="expression(alert(1))"/></style:style>';
  const result = read(drawing(rect('draw:style-name="Unsafe" onload="alert(1)" xlink:href="https://example.com"') +
    '<draw:path svg:width="1cm" svg:height="1cm" svg:viewBox="0 0 100 100" svg:d="M 0 0 L 10 10 &quot; onload=&quot;alert(1)"/>' +
    '<draw:frame svg:width="1cm" svg:height="1cm"><draw:image xlink:href="https://example.com/remote.png"/></draw:frame>' +
    '<draw:frame svg:width="1cm" svg:height="1cm"><draw:image xlink:href="Pictures/unsafe.svg"/></draw:frame>', style), "", {
      "Pictures/unsafe.svg": "data:image/svg+xml;base64," + Buffer.from('<svg onload="alert(1)"/>').toString("base64")
    });
  assert.equal(result.vectors, 1);
  assert.equal(result.shapes, 1);
  assert.equal(result.dropped, 2);
  assert.equal(result.slides[0].images.length, 1);
  assert.doesNotMatch(svg(result), /onload|href|https:|url\(|expression|script/i);
});

test("invalid and excessive geometry is rejected without corrupting other vectors", () => {
  const bad = '<draw:path svg:width="1cm" svg:height="1cm" svg:viewBox="0 0 100 100" svg:d="M0 0 A10 10 0 4 0 20 20"/>' +
    '<draw:polygon svg:width="1cm" svg:height="1cm" svg:viewBox="0 0 100 100" draw:points="0,0 5,5 1e999,5"/>' +
    rect('draw:transform="translate (url(https://example.com))"');
  const result = read(drawing(bad + rect()));
  assert.equal(result.vectors, 1);
  assert.equal(result.shapes, 3);
  assert.throws(() => read(drawing('<draw:g>'.repeat(110) + rect() + '</draw:g>'.repeat(110))), /nested too deeply/);
  assert.throws(() => read(drawing(rect().repeat(20001))), /20,000 shape/);
  assert.throws(() => read(drawing('x'.repeat(12 * 1024 * 1024))), /12 MB/);
});
