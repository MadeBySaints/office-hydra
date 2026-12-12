"use strict";

// Runs only in the disposable --smoke profile; no Node APIs in the renderer.
async function probe(){
  const previousView = document.querySelector(".view.active");
  const assert = (ok, message) => { if(!ok) throw new Error(message); };
  const form = (name, control, value, extra = {}) => ({
    id: name + Math.random(), kind: "form", x: 10, y: 10, w: 30, h: 10,
    text: value, html: value, size: 3, form: { name, control, value, ...extra }
  });
  const boxes = [
    form("Name", "text", "Alice", { maxLength: 20 }),
    form("Agreed", "checkbox", "Off", { onValue: "Yes" }),
    form("Colour", "choice", "b", { options: [{ value: "b", label: "Blue" }, { value: "r", label: "Red" }] }),
    form("Readonly", "text", "Fixed", { readOnly: true }),
    form("Pick", "radio", "A", { onValue: "A", checked: true }),
    form("Pick", "radio", "A", { onValue: "B" }),
    { id: "rotation", kind: "text", x: 20, y: 20, w: 30, h: 4,
      rotate: 90, text: "Turned", html: "Turned", size: 3 }
  ];
  for(let n = 0; n < 410; n++){
    boxes.push({ id: "dense" + n, x: 0, y: 0, w: 1, h: 1, text: "x", html: "x", size: 1 });
  }
  const meta = App.Files.create("deck", "__smoke forms", {
    slides: [{ layout: "blank", texts: boxes, images: [], tables: [] }]
  });
  document.querySelectorAll(".view").forEach(view => view.classList.toggle("active", view.id === "view-slides"));
  App.apps.slides.open(meta.id);
  const find = name => document.querySelector('.slide-text [aria-label="' + name + '"]');
  const name = find("Name");
  assert(name && name.tagName === "INPUT", "text control missing");
  name.value = "Bob <&>";
  name.dispatchEvent(new Event("input", { bubbles: true }));
  const checkbox = find("Agreed");
  assert(checkbox.type === "checkbox", "checkbox missing");
  checkbox.click();
  const choice = find("Colour");
  assert(choice.tagName === "SELECT", "choice missing");
  choice.value = "r";
  choice.dispatchEvent(new Event("change", { bubbles: true }));
  assert(find("Readonly").disabled, "readonly field enabled");
  document.querySelectorAll('.slide-text input[type="radio"]')[1].click();
  App.apps.slides.commit();
  const saved = App.Files.get(meta.id).slides[0].texts;
  assert(saved[0].form.value === "Bob <&>" && saved[0].html === "Bob &lt;&amp;&gt;", "text value not saved safely");
  assert(saved[1].form.checked && saved[1].text === "☒", "checkbox not saved");
  assert(saved[2].form.value === "r" && saved[2].text === "Red", "choice not saved");
  assert(!saved[4].form.checked && saved[5].form.checked, "radio group failed");
  assert(saved.length === 417, "dense text lost at normalization");
  assert(document.querySelector('[data-id="rotation"]').style.transform === "rotate(90deg)", "rotation missing");
  assert(App.storageBudget === 64 * 1024 * 1024, "desktop budget incorrect");

  const bytes = new Uint8Array(3 * 1024 * 1024 + 17);
  bytes.set([208, 207, 17, 224, 161, 177, 26, 225]);
  bytes[bytes.length - 1] = 197;
  const project = App.formats.vba.extract({ "xl/vbaProject.bin": bytes }).project;
  const macro = App.Files.create("sheet", "__smoke large opaque project", { vba: project });
  const restored = App.formats.vba.decode(App.Files.get(macro.id).vba.data);
  assert(restored.length === bytes.length && restored.at(-1) === 197, "larger VBA payload lost");
  const registrations = [["docs", "abw"], ["docs", "zabw"], ["sheets", "dif"], ["slides", "vsdx"]]
    .every(([app, ext]) => !!App.importers.find(app, ext));
  assert(registrations, "new format readers are not registered");
  assert(document.getElementById("slide-export-ppt") && document.getElementById("slide-export-pps"),
    "legacy deck export buttons missing");
  const legacy = App.formats.writers.ppt({ slides: [{ title: "Compatibility", body: "Editable" }] });
  assert(legacy[0] === 208 && legacy[1] === 207, "legacy deck writer did not return CFB");
  const chartTypes = [...document.getElementById("chart-type").options].map(option => option.value);
  assert(chartTypes.includes("doughnut") && chartTypes.includes("scatter"), "new chart choices missing");
  document.getElementById("slides-back").click();
  App.Files.remove(meta.id);
  App.Files.remove(macro.id);
  document.querySelectorAll(".view").forEach(view => view.classList.toggle("active", view === previousView));
  return { formControls: 6, denseBoxes: saved.length, rotation: true, macroBytes: restored.length,
    storageBudget: App.storageBudget, registrations, legacyBytes: legacy.length };
}
module.exports = "(" + probe.toString() + ")()";
