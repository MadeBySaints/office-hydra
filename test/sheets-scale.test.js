"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
global.window = { App: {} };
const Formula = require("../js/formula.js");
require("../js/charts.js");
const Charts = window.App.Charts;
const Odf = require("../js/formats/odf.js");

function calculate(formula, cells){
  const sheet = { name: "Sheet1", cells: Object.assign({}, cells, { B1: formula }) };
  Formula.setWorkbook({ tabs: [sheet], names: {} });
  return Formula.valueIn(sheet, "B1");
}

test("full-height sparse aggregates visit populated cells instead of allocating a million references", () => {
  const cells = { A1: "2", A1048576: "3" };
  assert.equal(calculate("=SUM(A1:A1048576)", cells), 5);
  assert.equal(calculate("=SUM(A1:A1048576,2)", cells), 7);
  assert.equal(calculate("=AVERAGE(A1:A1048576)", cells), 2.5);
  assert.equal(calculate("=COUNT(A1:A1048576)", cells), 2);
  assert.equal(calculate("=SUM(C1:C1048576)", cells), 0);
});

test("sparse aggregates propagate every invalid argument", () => {
  const cells = { A1: "2", A2: "3" };
  assert.equal(calculate("=SUM(A1:A2,A1:XFE1)", cells), "#REF!");
  assert.equal(calculate("=SUM(A1:A2,'Missing'!A1)", cells), "#REF!");
  assert.equal(calculate("=SUM(A1:A2,UNKNOWN)", cells), "#NAME?");
  assert.equal(calculate("=SUM(C1:C1048576,A1048577)", cells), "#REF!");
  assert.equal(calculate("=SUM(A1:A2,A1:A2:A3)", cells), "#REF!");
  assert.equal(calculate("=SUM(A1:A2,2)", cells), 7);
});

test("math and logical functions retain numbers in their names and nested arguments", () => {
  for(const [expression, expected] of [
    ["=LOG10(1000)", 3], ["=LOG(8,2)", 3], ["=LN(EXP(1))", 1],
    ["=CEILING(7,5)", 10], ["=FLOOR(7,5)", 5], ["=MROUND(7,5)", 5], ["=CEILING(-7,5)", -5], ["=FLOOR(-7,5)", -10],
    ["=ROUNDUP(-2.5,0)", -3], ["=ROUNDDOWN(-2.5,0)", -2], ["=MROUND(-7,-5)", -5],
    ["=ROUND(SIN(RADIANS(30)),2)", 0.5], ["=COS(0)", 1],
    ["=DEGREES(RADIANS(45))", 45], ["=AND(TRUE,NOT(FALSE))", 1], ["=OR(FALSE,TRUE)", 1]
  ]) assert.equal(calculate(expression, {}), expected, expression);
});

test("ODF repeated empty rows and columns preserve a far-corner cell without materializing blanks", () => {
  const source = '<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0">' +
    '<office:body><office:spreadsheet><table:table table:name="Far">' +
    '<table:table-row table:number-rows-repeated="1048575"><table:table-cell/></table:table-row>' +
    '<table:table-row><table:table-cell table:number-columns-repeated="16383"/><table:table-cell office:value-type="string"><text:p>Far</text:p></table:table-cell></table:table-row>' +
    '</table:table></office:spreadsheet></office:body></office:document-content>';
  const book = Odf.readSheet({ content: source });
  assert.equal(book.tabs[0].cells.XFD1048576, "Far");
  assert.deepEqual(Object.keys(book.tabs[0].cells), ["XFD1048576"]);
  assert.equal(book.rows, 1048576);
  assert.equal(book.cols, 16384);
});

test("ODS blank repeated rows and metadata-only heights retain their positions", () => {
  const content = '<office:document-content><office:automatic-styles>' +
    '<style:style style:name="rh" style:family="table-row"><style:table-row-properties style:row-height="18pt"/></style:style>' +
    '</office:automatic-styles><office:body><office:spreadsheet><table:table table:name="Sparse">' +
    '<table:table-row table:number-rows-repeated="2"><table:table-cell/></table:table-row>' +
    '<table:table-row><table:table-cell/><table:table-cell office:value-type="string"><text:p>Third row</text:p></table:table-cell></table:table-row>' +
    '<table:table-row table:number-rows-repeated="5"><table:table-cell/></table:table-row>' +
    '<table:table-row table:style-name="rh"><table:table-cell/></table:table-row>' +
    '</table:table></office:spreadsheet></office:body></office:document-content>';
  const book = Odf.readSheet({ content });
  assert.deepEqual(book.tabs[0].cells, { B3: "Third row" });
  assert.deepEqual(book.tabs[0].heights, { 8: 24 });
});

test("doughnut charts keep their OOXML type and visible hole", () => {
  const spec = { type: "doughnut", categories: ["A", "B"], series: [{ label: "Parts", values: [3, 7] }] };
  const xml = Charts.chartXml(spec, 1);
  assert.match(xml, /<c:doughnutChart>/);
  assert.match(xml, /<c:holeSize val="60"\/>/);
  assert.doesNotMatch(xml, /<c:catAx>/);
  assert.equal(Charts.fromChartXml(xml).type, "doughnut");
  assert.match(Charts.render(spec), /r="70.8" fill="#ffffff"/);
});

test("scatter charts keep numeric X values and value axes through OOXML", () => {
  const spec = { type: "scatter", categories: ["0", "1", "10"], series: [{ label: "XY", values: [2, 3, 4] }] };
  const xml = Charts.chartXml(spec, 2);
  assert.match(xml, /<c:scatterChart>/);
  assert.match(xml, /<c:xVal>/);
  assert.match(xml, /<c:yVal>/);
  assert.equal((xml.match(/<c:valAx>/g) || []).length, 2);
  assert.doesNotMatch(xml, /<c:catAx>/);
  const parsed = Charts.fromChartXml(xml);
  assert.equal(parsed.type, "scatter");
  assert.deepEqual(parsed.series[0].categories, ["0", "1", "10"]);
  const svg = Charts.render(parsed);
  assert.doesNotMatch(svg, /NaN|Infinity/);
  const xs = [...svg.matchAll(/<circle cx="([^"]+)"[^>]*r="3.2"/g)].map(m => Number(m[1]));
  assert.equal(xs.length, 3);
  assert.ok(xs[2] - xs[1] > (xs[1] - xs[0]) * 5, "numeric distances are not category spacing");
});
