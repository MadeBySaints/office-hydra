(function(root){
  "use strict";

  /* Native ODG pages retain editable ODF text/pictures/tables. Explicit standard
     vector geometry becomes a safe SVG layer; enhanced/custom geometry is
     counted rather than guessed. No source markup, URLs or formulas enter SVG. */

  const App = (root && root.App) || {};
  const Odf = App.odf || (typeof require === "function" ? require("./odf.js") : null);

  const PICTURE = /^(Pictures|Object)\//i;
  const IMAGE = /\.(png|jpe?g|gif|bmp|svg|webp)$/i;
  const SHAPES = {
    "draw:path": 1, "draw:circle": 1, "draw:ellipse": 1, "draw:rect": 1,
    "draw:line": 1, "draw:polygon": 1, "draw:polyline": 1, "draw:connector": 1,
    "draw:custom-shape": 1, "draw:regular-polygon": 1, "draw:caption": 1, "draw:measure": 1,
    "draw:control": 1, "draw:page-thumbnail": 1, "dr3d:scene": 1
  };

  function labelOf(name){
    const label = String(name || "Imported drawing").replace(/\.[a-z0-9]{1,10}$/i, "").trim();
    return (label || "Imported drawing").slice(0, 80);
  }

  function namesOf(ctx){
    if(ctx && typeof ctx.names === "function") return ctx.names();
    return Object.keys((ctx && ctx.entries) || {});
  }

  function safePicture(url){
    return typeof url === "string" && url.length <= 8 * 1024 * 1024 &&
      /^data:image\/(png|jpe?g|gif|bmp|webp);base64,[a-z0-9+/]+=*$/i.test(url);
  }

  function mediaOf(ctx){
    const media = {};
    let bytes = 0;
    namesOf(ctx).forEach(name => {
      if(!PICTURE.test(name) || !IMAGE.test(name)) return;
      const url = typeof ctx.dataUrl === "function" ? ctx.dataUrl(name) : "";
      if(!safePicture(url) || bytes + url.length > 32 * 1024 * 1024) return;
      bytes += url.length;
      media[name] = url;
      try { media[decodeURIComponent(name)] = url; } catch(e){}
    });
    return media;
  }

  function countShapes(xml){
    if(!xml || !Odf || typeof Odf.parseXml !== "function") return 0;
    const stack = [Odf.parseXml(xml)];
    let count = 0;
    let guard = 0;
    while(stack.length && guard++ < 200000){
      const node = stack.pop();
      if(SHAPES[node.name]) count++;
      (node.children || []).forEach(child => stack.push(child));
    }
    return count;
  }

  const MAX_XML = 12 * 1024 * 1024;
  const MAX_SVG = 16 * 1024 * 1024;
  const NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  const IDENTITY = [1, 0, 0, 1, 0, 0];

  function esc(value){
    return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function attr(node, key){ return String((node.attrs || {})[key] || ""); }
  function child(node, name){ return (node.children || []).find(n => n.name === name); }
  function each(node, visit, depth){
    depth = depth || 0;
    if(depth > 100) throw new Error("That drawing is nested too deeply.");
    visit(node);
    (node.children || []).forEach(n => each(n, visit, depth + 1));
  }
  function find(node, name){ const out = []; each(node, n => { if(n.name === name) out.push(n); }); return out; }
  function tree(xml){
    if(xml.length > MAX_XML) throw new Error("That drawing XML exceeds the 12 MB import limit.");
    const parsed = Odf.parseXml(xml);
    let count = 0;
    each(parsed, () => { if(++count > 200000) throw new Error("That drawing contains too many XML nodes."); });
    return parsed;
  }
  function n(value){
    if(!NUMBER.test(String(value))) throw new Error("Invalid drawing number");
    const number = Number(value);
    if(!Number.isFinite(number) || Math.abs(number) > 1e8) throw new Error("Drawing coordinate outside supported bounds");
    return number;
  }
  function length(value, fallback){
    if(value === "" || value == null){ if(fallback !== undefined) return fallback; throw new Error("Missing drawing length"); }
    const m = String(value).trim().match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)(cm|mm|in|pt|pc|px)?$/i);
    if(!m) throw new Error("Unsupported drawing length");
    return n(m[1]) * ({ cm: 96 / 2.54, mm: 96 / 25.4, in: 96, pt: 96 / 72, pc: 16, px: 1 }[(m[2] || "px").toLowerCase()]);
  }
  function num(value){ return String(Math.round(value * 1e6) / 1e6); }
  function mul(a, b){
    return [a[0]*b[0]+a[2]*b[1], a[1]*b[0]+a[3]*b[1], a[0]*b[2]+a[2]*b[3],
      a[1]*b[2]+a[3]*b[3], a[0]*b[4]+a[2]*b[5]+a[4], a[1]*b[4]+a[3]*b[5]+a[5]];
  }
  function transform(value){
    if(!value) return IDENTITY;
    if(value.length > 4096) throw new Error("Too many drawing transforms");
    let matrix = IDENTITY;
    let last = 0;
    let count = 0;
    const re = /([a-zA-Z]+)\s*\(([^()]*)\)/g;
    let m;
    while((m = re.exec(value))){
      if(!/^[\s,]*$/.test(value.slice(last, m.index)) || ++count > 64) throw new Error("Invalid drawing transform");
      last = re.lastIndex;
      const parts = m[2].trim().split(/[\s,]+/).filter(Boolean);
      const name = m[1];
      let next;
      if(name === "translate" && parts.length >= 1 && parts.length <= 2) next = [1, 0, 0, 1, length(parts[0]), length(parts[1], 0)];
      else if(name === "scale" && parts.length >= 1 && parts.length <= 2) next = [n(parts[0]), 0, 0, n(parts[1] || parts[0]), 0, 0];
      else if(name === "rotate" && parts.length === 1){
        // ODF angles are radians. ODF's positive rotation is counterclockwise
        // on the page; SVG's y-down matrix needs the opposite sign.
        const a = n(parts[0]); next = [Math.cos(a), -Math.sin(a), Math.sin(a), Math.cos(a), 0, 0];
      } else if((name === "skewX" || name === "skewY") && parts.length === 1){
        const t = Math.tan(n(parts[0]));
        next = name === "skewX" ? [1, 0, -t, 1, 0, 0] : [1, -t, 0, 1, 0, 0];
      } else if(name === "matrix" && parts.length === 6){
        next = parts.map(n);
        // ODF matrix translations use 1/100 mm, independently of the path's
        // viewBox. Confirmed against LibreOffice's native Draw import/export.
        next[4] *= 96 / 2540; next[5] *= 96 / 2540;
      } else throw new Error("Unsupported drawing transform");
      matrix = mul(next, matrix); // ODF applies the listed operations in order.
      if(matrix.some(v => !Number.isFinite(v) || Math.abs(v) > 1e8)) throw new Error("Drawing transform outside supported bounds");
    }
    if(!count || !/^[\s,]*$/.test(value.slice(last))) throw new Error("Invalid drawing transform");
    return matrix;
  }
  function matrixAttr(matrix){ return ' transform="matrix(' + matrix.map(num).join(" ") + ')"'; }
  function colour(value, fallback){ return /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(value) ? value : fallback; }
  function opacity(value){
    if(!value) return "1";
    const m = value.match(/^([\d.]+)%$/);
    if(!m || !NUMBER.test(m[1])) throw new Error("Unsupported drawing opacity");
    return num(Math.max(0, Math.min(1, Number(m[1]) / 100)));
  }
  function styleMaps(docs){
    const map = Object.create(null);
    let defaults = {};
    const dashes = Object.create(null);
    docs.forEach(doc => each(doc, node => {
      if(node.name === "style:default-style" && attr(node, "style:family") === "graphic") defaults = Object.assign(defaults, (child(node, "style:graphic-properties") || {}).attrs);
      if(node.name === "style:style" && attr(node, "style:family") === "graphic"){
        map[attr(node, "style:name")] = { parent: attr(node, "style:parent-style-name"), props: (child(node, "style:graphic-properties") || {}).attrs || {} };
      }
      if(node.name === "draw:stroke-dash") dashes[attr(node, "draw:name")] = node.attrs;
    }));
    function resolve(name, seen){
      seen = seen || new Set();
      if(!name || !map[name] || seen.has(name) || seen.size > 32) return defaults;
      seen.add(name);
      return Object.assign({}, resolve(map[name].parent, seen), map[name].props);
    }
    return { resolve, dashes };
  }
  function paint(props, maps, line, unit){
    const fill = line ? "none" : (props["draw:fill"] || "solid");
    const stroke = props["draw:stroke"] || "solid";
    if(!/^(solid|none)$/.test(fill) || !/^(solid|none|dash)$/.test(stroke)) throw new Error("Unsupported drawing paint");
    const width = length(props["svg:stroke-width"], 1);
    if(width < 0) throw new Error("Invalid stroke width");
    let warning = !!(props["draw:marker-start"] || props["draw:marker-end"] || props["draw:shadow"] === "visible" || props["draw:opacity-name"]);
    let out = ' fill="' + (fill === "none" ? "none" : colour(props["draw:fill-color"], "#ffffff")) + '"' +
      ' stroke="' + (stroke === "none" ? "none" : colour(props["svg:stroke-color"], "#000000")) + '"' +
      ' stroke-width="' + num(width / (unit || 1)) + '" fill-opacity="' + opacity(props["draw:opacity"]) + '"' +
      ' stroke-opacity="' + opacity(props["svg:stroke-opacity"]) + '"';
    const join = props["draw:stroke-linejoin"];
    if(/^(miter|round|bevel)$/.test(join)) out += ' stroke-linejoin="' + join + '"';
    const cap = props["svg:stroke-linecap"];
    if(/^(butt|round|square)$/.test(cap)) out += ' stroke-linecap="' + cap + '"';
    if(stroke === "dash"){
      const dash = maps.dashes[props["draw:stroke-dash"]];
      if(!dash) warning = true;
      else {
        const seq = [];
        const distance = length(dash["draw:distance"]);
        for(let i = 1; i <= 2; i++){
          const count = parseInt(dash["draw:dots" + i] || "0", 10);
          if(!Number.isFinite(count) || count < 0 || count > 32) throw new Error("Unsupported dash pattern");
          const size = length(dash["draw:dots" + i + "-length"], width);
          if(size < 0 || distance <= 0) throw new Error("Invalid dash pattern");
          for(let j = 0; j < count; j++) seq.push(num(Math.max(size, 0.01) / (unit || 1)), num(distance / (unit || 1)));
        }
        if(seq.length) out += ' stroke-dasharray="' + seq.join(" ") + '"';
        else warning = true;
        if(dash["draw:style"] === "round") out += ' stroke-linecap="round"';
      }
    }
    return { attrs: out, warning };
  }
  function numbers(value){
    if(!value || value.length > 256000) throw new Error("Invalid drawing points");
    return value.trim().split(/[\s,]+/).map(n);
  }
  function pathData(value){
    if(!value || value.length > 256000 || /[^MmZzLlHhVvCcSsQqTtAa\d+eE.,\s-]/.test(value)) throw new Error("Unsupported drawing path");
    const tokens = value.match(/[MmZzLlHhVvCcSsQqTtAa]|[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/g) || [];
    if(tokens.length > 40000 || !/^[Mm]$/.test(tokens[0])) throw new Error("Invalid drawing path");
    if(value.replace(/[MmZzLlHhVvCcSsQqTtAa]|[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/g, "").replace(/[\s,]/g, "")) throw new Error("Invalid drawing path");
    const arity = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };
    let command = "";
    let values = [];
    function flush(){
      if(!command) return;
      const size = arity[command.toLowerCase()];
      if(size ? !values.length || values.length % size : values.length) throw new Error("Invalid drawing path arguments");
      if(command.toLowerCase() === "a") for(let i = 0; i < values.length; i += 7){
        if(values[i] < 0 || values[i + 1] < 0 || ![0, 1].includes(values[i + 3]) || ![0, 1].includes(values[i + 4])) throw new Error("Invalid drawing arc");
      }
    }
    tokens.forEach(t => { if(/^[a-z]$/i.test(t)){ flush(); command = t; values = []; } else values.push(n(t)); });
    flush();
    return tokens.join(" ");
  }
  function geometry(node){
    const a = key => attr(node, "svg:" + key);
    const name = node.name.slice(5);
    const line = name === "line" || name === "connector" || name === "polyline";
    if(name === "line" || (name === "connector" && attr(node, "draw:type") === "line")){
      if(name === "connector" && attr(node, "draw:type") && attr(node, "draw:type") !== "line") throw new Error("Connector route is not explicit");
      return { tag: '<line x1="' + num(length(a("x1"))) + '" y1="' + num(length(a("y1"))) +
        '" x2="' + num(length(a("x2"))) + '" y2="' + num(length(a("y2"))) + '"', line, matrix: IDENTITY, unit: 1 };
    }
    if(name === "connector") throw new Error("Connector route is not supported");
    if((name === "circle" && a("r")) || (name === "ellipse" && a("rx") && a("ry"))){
      if(attr(node, "draw:kind") && attr(node, "draw:kind") !== "full") throw new Error("Unsupported ellipse segment");
      const rx = length(a("r") || a("rx")), ry = length(a("r") || a("ry"));
      if(rx <= 0 || ry <= 0) throw new Error("Invalid drawing radius");
      return { tag: '<ellipse cx="' + num(length(a("cx"))) + '" cy="' + num(length(a("cy"))) +
        '" rx="' + num(rx) + '" ry="' + num(ry) + '"', line: false, matrix: IDENTITY, unit: 1 };
    }
    const x = length(a("x"), 0), y = length(a("y"), 0);
    const w = length(a("width")), h = length(a("height"));
    if(w <= 0 || h <= 0) throw new Error("Invalid drawing dimensions");
    if(name === "rect"){
      const radius = length(attr(node, "draw:corner-radius"), 0);
      if(radius < 0) throw new Error("Invalid drawing radius");
      return { tag: '<rect x="' + num(x) + '" y="' + num(y) + '" width="' + num(w) + '" height="' + num(h) +
        '" rx="' + num(Math.min(radius, w / 2, h / 2)) + '"', line: false, matrix: IDENTITY, unit: 1 };
    }
    if(name === "circle" || name === "ellipse"){
      if(attr(node, "draw:kind") && attr(node, "draw:kind") !== "full") throw new Error("Unsupported ellipse segment");
      return { tag: '<ellipse cx="' + num(x + w / 2) + '" cy="' + num(y + h / 2) + '" rx="' + num(w / 2) +
        '" ry="' + num(h / 2) + '"', line: false, matrix: IDENTITY, unit: 1 };
    }
    if(!["path", "polygon", "polyline", "connector"].includes(name)) throw new Error("Unsupported enhanced drawing geometry");
    const box = numbers(a("viewBox"));
    if(box.length !== 4 || box[2] <= 0 || box[3] <= 0) throw new Error("Invalid drawing viewBox");
    const sx = w / box[2], sy = h / box[3];
    let tag;
    if(name === "path" || name === "connector") tag = '<path d="' + pathData(a("d")) + '"';
    else {
      const points = numbers(attr(node, "draw:points"));
      if(points.length < (name === "polygon" ? 6 : 4) || points.length % 2 || points.length > 40000) throw new Error("Invalid drawing points");
      tag = '<' + name + ' points="' + points.map(num).join(" ") + '"';
    }
    return { tag, line, matrix: [sx, 0, 0, sy, x - box[0] * sx, y - box[1] * sy], unit: Math.sqrt(sx * sy), warning: Math.abs(sx / sy - 1) > 0.001 };
  }
  function pageSize(node, docs, fallback){
    const masters = docs.flatMap(doc => find(doc, "style:master-page"));
    const master = masters.find(m => attr(m, "style:name") === attr(node, "draw:master-page-name"));
    const layouts = docs.flatMap(doc => find(doc, "style:page-layout"));
    const layout = master && layouts.find(l => attr(l, "style:name") === attr(master, "style:page-layout-name"));
    const props = layout && child(layout, "style:page-layout-properties");
    if(!props) return fallback;
    const width = length(attr(props, "fo:page-width")), height = length(attr(props, "fo:page-height"));
    if(width <= 0 || height <= 0 || width > 100000 || height > 100000) throw new Error("Unsupported drawing page size");
    return { width, height };
  }
  function textXml(node){
    if(node.name === "#text") return esc(node.text);
    if(node.name === "#document") return node.children.map(textXml).join("");
    // The ODF deck reader already handles real text carried by custom shapes.
    // Normalize the element name only so text in standard shapes stays editable.
    const name = SHAPES[node.name] ? "draw:custom-shape" : node.name;
    return "<" + name + Object.keys(node.attrs).map(k => " " + k + '="' + esc(node.attrs[k]) + '"').join("") + ">" +
      (node.children || []).map(textXml).join("") + "</" + name + ">";
  }
  function svgUrl(svg){
    return "data:image/svg+xml;base64," + (typeof Buffer !== "undefined" ? Buffer.from(svg, "utf8").toString("base64") : btoa(unescape(encodeURIComponent(svg))));
  }

  function read(ctx){
    if(!ctx || !ctx.entries) throw new Error("That drawing is not a readable .odg package.");
    const content = typeof ctx.entryText === "function" ? ctx.entryText("content.xml") : "";
    if(!content || !/<office:drawing[\s>]/i.test(content)) throw new Error("That file is not an OpenDocument drawing.");
    const styles = typeof ctx.entryText === "function" ? ctx.entryText("styles.xml") : "";
    const doc = tree(content), styleDoc = tree(styles);
    const docs = [styleDoc, doc];
    const pages = find(doc, "draw:page");
    if(pages.length > 200) throw new Error("That drawing exceeds the 200 page import limit.");
    let shapes = 0;
    each(doc, node => { if(SHAPES[node.name] && ++shapes > 20000) throw new Error("That drawing exceeds the 20,000 shape import limit."); });
    const parsed = Odf.readDeck({ content: textXml(doc), styles, media: mediaOf(ctx) });
    if(!parsed.slides.length) throw new Error("That drawing has no pages OfficeHydra can read.");
    const maps = styleMaps(docs);
    parsed.shapes = 0;
    parsed.vectors = 0;
    parsed.vectorWarnings = 0;
    let bytes = 0, imageBytes = 0;
    pages.forEach((page, index) => {
      const size = pageSize(page, docs, parsed.page);
      let svg = "";
      function visit(node, inherited){
        if(node.name === "presentation:notes") return;
        if(SHAPES[node.name]){
          try {
            const g = geometry(node);
            const t = mul(inherited, transform(attr(node, "draw:transform")));
            const p = paint(maps.resolve(attr(node, "draw:style-name")), maps, g.line, g.unit);
            const element = '<g' + matrixAttr(t) + '><g' + matrixAttr(g.matrix) + '>' + g.tag + p.attrs + '/></g></g>';
            if(bytes + element.length > MAX_SVG) throw new Error("That drawing exceeds the 16 MB vector import limit.");
            svg += element;
            bytes += element.length;
            parsed.vectors++;
            if(g.warning || p.warning) parsed.vectorWarnings++;
          } catch(error){
            if(/import limit/.test(error.message)) throw error;
            parsed.shapes++;
          }
          return;
        }
        let t = inherited;
        if(node.name === "draw:g"){
          try { t = mul(inherited, transform(attr(node, "draw:transform"))); }
          catch(error){
            each(node, n => { if(SHAPES[n.name]) parsed.shapes++; });
            return;
          }
        }
        (node.children || []).forEach(n => visit(n, t));
      }
      visit(page, IDENTITY);
      const slide = parsed.slides[index];
      slide.images = slide.images.filter(image => {
        if(!safePicture(image.src) || imageBytes + image.src.length > 32 * 1024 * 1024){ parsed.dropped++; return false; }
        imageBytes += image.src.length;
        return true;
      });
      // Slides use a 16:9 canvas. Letterbox each native drawing page and apply
      // the same map to editable pictures/tables so they align with vectors.
      const scale = Math.min(960 / size.width, 540 / size.height);
      const px = (960 - size.width * scale) / 2, py = (540 - size.height * scale) / 2;
      slide.images.concat(slide.tables).forEach(item => {
        item.x = (px + item.x / 100 * parsed.page.width * scale) / 960 * 100;
        item.y = (py + item.y / 100 * parsed.page.height * scale) / 540 * 100;
        item.w *= parsed.page.width * scale / 960;
        item.h *= parsed.page.height * scale / 540;
      });
      if(svg){
        const source = '<svg xmlns="http://www.w3.org/2000/svg" width="' + num(size.width) + '" height="' + num(size.height) +
          '" viewBox="0 0 ' + num(size.width) + " " + num(size.height) + '" preserveAspectRatio="none">' + svg + '</svg>';
        slide.images.unshift({ id: "odg-vectors-" + (index + 1), src: svgUrl(source), x: px / 960 * 100, y: py / 540 * 100, w: size.width * scale / 960 * 100, h: size.height * scale / 540 * 100 });
        if(!slide.title && !slide.body && !slide.tables.length) slide.layout = "blank";
      }
    });
    return parsed;
  }

  function register(registry){
    if(!registry || typeof registry.register !== "function") return;
    registry.register({
      id: "odf-drawing",
      app: "slides",
      label: "OpenDocument drawing",
      exts: ["odg"],
      run(ctx){
        const A = root.App;
        const parsed = read(ctx);
        const meta = A.files.create("deck", labelOf(ctx.name), {
          accent: "#f2c35b", theme: "crown", index: 0, transition: "none", numbers: false,
          master: { bg: "", ink: "", font: "", title: 100, body: 100 },
          layouts: {}, slides: parsed.slides
        });
        A.apps.slides.open(meta.id);
        const skipped = (parsed.dropped || 0) + (parsed.shapes || 0);
        const approximated = parsed.vectorWarnings || 0;
        A.toast("Imported " + parsed.slides.length +
          (parsed.slides.length === 1 ? " drawing page" : " drawing pages") + " from " + ctx.name +
          (skipped ? " \u00b7 " + skipped + " unsupported item" + (skipped === 1 ? "" : "s") + " skipped" : "") +
          (approximated ? " \u00b7 " + approximated + " vector style" + (approximated === 1 ? "" : "s") + " approximated" : ""));
        return meta;
      }
    });
  }

  const API = { read, mediaOf, countShapes, register };

  if(root){
    App.formats = App.formats || {};
    App.formats.odg = API;
    if(App.importers) register(App.importers);
  }
  if(typeof module === "object" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : null);
