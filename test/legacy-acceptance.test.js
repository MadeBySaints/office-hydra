"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const zlib = require("node:zlib");
const { execFileSync } = require("node:child_process");
const { pathToFileURL } = require("node:url");
const W = require("../js/formats/writers.js");

const soffice = [process.env.SOFFICE, "/usr/bin/soffice", "/usr/local/bin/soffice",
  "C:\\Program Files\\LibreOffice\\program\\soffice.exe",
  "/Applications/LibreOffice.app/Contents/MacOS/soffice"]
  .find(file => file && fs.existsSync(file));

function parts(file){
  const bytes = fs.readFileSync(file);
  let end = bytes.length - 22;
  while(end >= 0 && bytes.readUInt32LE(end) !== 0x06054b50) end--;
  assert.ok(end >= 0, "LibreOffice wrote a ZIP container");
  const out = {};
  let at = bytes.readUInt32LE(end + 16);
  for(let count = bytes.readUInt16LE(end + 10); count > 0; count--){
    const method = bytes.readUInt16LE(at + 10), size = bytes.readUInt32LE(at + 20);
    const nameLength = bytes.readUInt16LE(at + 28), extra = bytes.readUInt16LE(at + 30);
    const comment = bytes.readUInt16LE(at + 32), local = bytes.readUInt32LE(at + 42);
    const name = bytes.subarray(at + 46, at + 46 + nameLength).toString();
    const start = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
    const packed = bytes.subarray(start, start + size);
    out[name] = method === 8 ? zlib.inflateRawSync(packed) : packed;
    at += 46 + nameLength + extra + comment;
  }
  return out;
}

test("LibreOffice reads editable rich DOC and genuine PPT/PPS exports", {
  skip: !soffice || process.env.OFFICEHYDRA_SKIP_LO === "1", timeout: 180000
}, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "officehydra-legacy-acceptance-"));
  try {
    const png = "data:image/png;base64," + fs.readFileSync(path.join(__dirname, "../assets/icons/office.png")).toString("base64");
    fs.writeFileSync(path.join(dir, "report.doc"), W.doc({
      html: '<p style="text-align:center">Editable <b>bold</b> and <i>italic</i></p>' +
        '<table><tr><td>Item</td><td>Total</td></tr><tr><td>Alpha</td><td>7</td></tr></table>' +
        '<p><img src="' + png + '" width="64" height="64"></p>'
    }));
    const deck = { slides: [
      { title: "First slide", body: "Editable body", images: [{ src: png, x: 60, y: 30, w: 20, h: 30 }] },
      { layout: "blank", texts: [{ x: 10, y: 20, w: 60, h: 15, size: 4,
        rotate: 15, text: "Rotated second slide", html: "Rotated second slide" }] }
    ] };
    fs.writeFileSync(path.join(dir, "presentation.ppt"), W.ppt(deck));
    fs.writeFileSync(path.join(dir, "slideshow.pps"), W.pps(deck));
    const profile = pathToFileURL(path.join(dir, "profile")).href;
    const convert = (format, files) => execFileSync(soffice,
      ["--headless", "--norestore", "-env:UserInstallation=" + profile,
        "--convert-to", format, "--outdir", dir].concat(files.map(file => path.join(dir, file))),
      { timeout: 90000, stdio: "pipe" });
    convert("docx", ["report.doc"]);
    convert("pptx", ["presentation.ppt", "slideshow.pps"]);
    const word = parts(path.join(dir, "report.docx"));
    const xml = word["word/document.xml"].toString();
    assert.match(xml, /<w:b(?:\s|\/|>)/);
    assert.match(xml, /<w:i(?:\s|\/|>)/);
    assert.match(xml, /<w:tbl>/);
    assert.match(xml, /Alpha/);
    assert.ok(Object.keys(word).some(name => /^word\/media\//.test(name)));
    for(const file of ["presentation.pptx", "slideshow.pptx"]){
      const slides = parts(path.join(dir, file));
      const first = slides["ppt/slides/slide1.xml"].toString();
      const second = slides["ppt/slides/slide2.xml"].toString();
      assert.match(first, /<a:t>First slide<\/a:t>/);
      assert.match(first, /<a:t>Editable body<\/a:t>/);
      assert.match(second, /<a:t>Rotated second slide<\/a:t>/);
      assert.match(second, /rot="900000"/);
      assert.ok(Object.keys(slides).some(name => /^ppt\/media\//.test(name)));
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
