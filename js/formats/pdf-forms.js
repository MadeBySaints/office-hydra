(function(root){
  "use strict";

  const esc = value => String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  function clean(raw){
    if(!raw || typeof raw !== "object") return null;
    const control = ["text", "checkbox", "radio", "choice", "button"].includes(raw.control) ? raw.control : "text";
    return {
      name: String(raw.name || "").slice(0, 120), value: String(raw.value || "").slice(0, 32768),
      control, type: String(raw.type || "Tx"), onValue: String(raw.onValue || "Yes").slice(0, 500),
      checked: !!raw.checked, readOnly: !!raw.readOnly, required: !!raw.required,
      multiline: !!raw.multiline, maxLength: Math.max(0, Math.min(32768, Number(raw.maxLength) || 0)),
      options: (Array.isArray(raw.options) ? raw.options : []).slice(0, 1000)
        .filter(option => option && typeof option === "object").map(option => ({
        value: String(option.value || "").slice(0, 1000), label: String(option.label || option.value || "").slice(0, 1000)
      }))
    };
  }

  function display(form){
    if(form.control === "checkbox" || form.control === "radio") return form.checked ? "☒" : "☐";
    const option = form.options.find(item => item.value === form.value);
    return option ? option.label : form.value;
  }

  function setValue(deck, source, value){
    if(!source.form || source.form.readOnly) return;
    const name = source.form.name;
    (deck.slides || []).forEach(slide => (slide.texts || []).forEach(box => {
      if(!box.form || (box !== source && (!name || box.form.name !== name))) return;
      box.form.value = String(value || "").slice(0, box.form.maxLength || 32768);
      box.form.checked = box.form.value === box.form.onValue;
      box.text = display(box.form);
      box.html = esc(box.text);
    }));
  }

  function control(form, document){
    let element;
    if(form.control === "choice"){
      element = document.createElement("select");
      form.options.forEach(item => {
        const option = document.createElement("option");
        option.value = item.value; option.textContent = item.label;
        element.appendChild(option);
      });
    } else if(form.control === "button"){
      element = document.createElement("button");
      element.type = "button";
      element.textContent = form.value || form.name || "PDF button";
      element.disabled = true;
      element.title = "PDF actions are not executed";
    } else if(form.control === "text" && form.multiline){
      element = document.createElement("textarea");
    } else {
      element = document.createElement("input");
      element.type = form.control === "checkbox" || form.control === "radio" ? form.control : "text";
      if(form.control === "radio" && form.name) element.name = "pdf-field-" + form.name;
    }
    element.value = form.value;
    element.checked = form.checked;
    element.disabled = element.disabled || form.readOnly;
    element.required = form.required;
    if(form.maxLength) element.maxLength = form.maxLength;
    element.setAttribute("aria-label", form.name || "PDF form field");
    return element;
  }

  const api = { clean, display, setValue, control };
  if(root){
    root.App = root.App || {};
    root.App.formats = root.App.formats || {};
    root.App.formats.pdfForms = api;
  }
  if(typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : null);
