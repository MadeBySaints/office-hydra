(function(root){
  "use strict";

  /* Visio OPC packages: pages, masters, cached ShapeSheet cells and geometry.
     Formulas are never evaluated. Readable paths become one safe SVG layer;
     shape text remains separately editable at its page position. */
  const Odf = typeof module === "object" && module.exports
    ? require("./odf.js") : root.App.odf;
  const esc = value => String(value == null ? "" : value).replace(/&/g, "&amp;")
    .replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const nameOf = node => String(node && node.name || "").split(":").pop();
  const attr = (node, key) => String(node && node.attrs && node.attrs[key] || "");
  const kids = (node, name) => (node && node.children || []).filter(child => nameOf(child) === name);
  const kid = (node, name) => kids(node, name)[0] || null;
  function textOf(node){
    const stack = node ? [node] : [], parts = [];
    let nodes = 0, size = 0;
    while(stack.length){
      if(++nodes > 100000) throw new Error("That Visio text is nested too deeply or is too large.");
      const item = stack.pop();
      if(nameOf(item) === "#text"){
        size += (item.text || "").length;
        if(size > 1024 * 1024) throw new Error("That Visio text block is larger than 1 MB.");
        parts.push(item.text || "");
      } else {
        const children = item.children || [];
        for(let at = children.length - 1; at >= 0; at--) stack.push(children[at]);
      }
    }
    return parts.join("");
  }
  const n = (value, fallback) => Number.isFinite(Number(value)) && value !== "" ? Number(value) : (fallback || 0);
  const fmt = value => String(Math.round(value * 100000) / 100000);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function resolve(base, target){
    if(!target || /^[a-z][\w+.-]*:|^[\\/]/i.test(target)) return "";
    let decoded;
    try { decoded = decodeURIComponent(target).replace(/\\/g, "/"); } catch(e){ return ""; }
    if(/[\0?#]/.test(decoded)) return "";
    const parts = base.split("/").slice(0, -1);
    for(const part of decoded.split("/")){
      if(part === "." || part === "") continue;
      if(part === ".."){ if(!parts.length) return ""; parts.pop(); }
      else parts.push(part);
    }
    return parts.join("/");
  }

  function relationships(ctx, part){
    const slash = part.lastIndexOf("/");
    const rel = part.slice(0, slash + 1) + "_rels/" + part.slice(slash + 1) + ".rels";
    const out = {};
    const document = Odf.parseXml(ctx.entryText(rel));
    const root = kid(document, "Relationships");
    kids(root, "Relationship").forEach(item => {
      if(attr(item, "TargetMode").toLowerCase() === "external") return;
      const path = resolve(part, attr(item, "Target"));
      if(path) out[attr(item, "Id")] = path;
    });
    return out;
  }

  function cells(node, inherited){
    const out = Object.assign({}, inherited || {});
    kids(node, "Cell").forEach(cell => { out[attr(cell, "N")] = attr(cell, "V"); });
    return out;
  }

  function multiply(a, b){
    return [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
      a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
      a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  }
  const point = (m, x, y) => ({ x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] });

  function matrix(c){
    const angle = n(c.Angle);
    const x = c.FlipX === "1" ? -1 : 1, y = c.FlipY === "1" ? -1 : 1;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const out = [cos * x, sin * x, -sin * y, cos * y, n(c.PinX), n(c.PinY)];
    const locX = n(c.LocPinX, n(c.Width) / 2), locY = n(c.LocPinY, n(c.Height) / 2);
    out[4] -= out[0] * locX + out[2] * locY;
    out[5] -= out[1] * locX + out[3] * locY;
    return out;
  }

  function styleColour(value, palette, fallback){
    if(/^#[0-9a-f]{6}$/i.test(value || "")) return value;
    return palette[value] || fallback;
  }

  function sections(node, base){
    const map = {};
    [base, node].forEach(source => kids(source, "Section").forEach(section => {
      const key = attr(section, "N") + ":" + attr(section, "IX");
      if(attr(section, "Del") === "1"){ delete map[key]; return; }
      const prior = map[key] || { name: attr(section, "N"), props: {}, rows: {} };
      prior.props = cells(section, prior.props);
      kids(section, "Row").forEach(row => {
        const id = attr(row, "IX") || attr(row, "N");
        if(attr(row, "Del") === "1"){ delete prior.rows[id]; return; }
        const old = prior.rows[id] || { type: "", props: {} };
        prior.rows[id] = { type: attr(row, "T") || old.type, props: cells(row, old.props) };
      });
      map[key] = prior;
    }));
    return Object.values(map);
  }

  function geometry(section, width, height){
    const out = [];
    let unsupported = 0, previous = { x: 0, y: 0 };
    const rows = Object.keys(section.rows).sort((a, b) => Number(a) - Number(b)).map(key => section.rows[key]);
    for(const row of rows){
      const p = row.props;
      const relative = /^Rel/.test(row.type);
      const x = n(p.X) * (relative ? width : 1), y = n(p.Y) * (relative ? height : 1);
      if(row.type === "MoveTo" || row.type === "RelMoveTo") out.push("M" + fmt(x) + " " + fmt(y));
      else if(row.type === "LineTo" || row.type === "RelLineTo") out.push("L" + fmt(x) + " " + fmt(y));
      else if(row.type === "CubBezTo" || row.type === "RelCubBezTo"){
        const sx = relative ? width : 1, sy = relative ? height : 1;
        out.push("C" + [n(p.A) * sx, n(p.B) * sy, n(p.C) * sx, n(p.D) * sy, x, y].map(fmt).join(" "));
      } else if(row.type === "ArcTo"){
        const sagitta = n(p.A), chord = Math.hypot(x - previous.x, y - previous.y);
        if(!sagitta || !chord) out.push("L" + fmt(x) + " " + fmt(y));
        else {
          const radius = chord * chord / (8 * Math.abs(sagitta)) + Math.abs(sagitta) / 2;
          out.push("A" + fmt(radius) + " " + fmt(radius) + " 0 " +
            (Math.abs(sagitta) > chord / 2 ? 1 : 0) + " " + (sagitta < 0 ? 1 : 0) + " " + fmt(x) + " " + fmt(y));
        }
      } else if(row.type === "Ellipse"){
        const rx = Math.hypot(n(p.A) - x, n(p.B) - y), ry = Math.hypot(n(p.C) - x, n(p.D) - y);
        const rotation = Math.atan2(n(p.B) - y, n(p.A) - x) * 180 / Math.PI;
        const dx = n(p.A) - x, dy = n(p.B) - y;
        out.push("M" + fmt(x + dx) + " " + fmt(y + dy) + " A" + fmt(rx) + " " + fmt(ry) + " " + fmt(rotation) +
          " 1 0 " + fmt(x - dx) + " " + fmt(y - dy) + " A" + fmt(rx) + " " + fmt(ry) + " " + fmt(rotation) +
          " 1 0 " + fmt(x + dx) + " " + fmt(y + dy) + " Z");
      } else unsupported++;
      previous = { x, y };
    }
    // Drawing an incomplete path would change its fill and invent its shape.
    return { d: unsupported ? "" : out.join(" "), unsupported };
  }

  function read(ctx){
    if(!ctx || !ctx.entries || typeof ctx.entryText !== "function") throw new Error("That file is not a Visio drawing package.");
    const original = ctx, xmlCache = {};
    let xmlBytes = 0;
    ctx = {
      entries: original.entries,
      dataUrl(name){ return typeof original.dataUrl === "function" ? original.dataUrl(name) : ""; },
      entryText(name){
        if(Object.prototype.hasOwnProperty.call(xmlCache, name)) return xmlCache[name];
        const value = String(original.entryText(name) || "");
        xmlBytes += value.length;
        if(value.length > 12 * 1024 * 1024 || xmlBytes > 64 * 1024 * 1024){
          throw new Error("That Visio XML is too large to import.");
        }
        xmlCache[name] = value;
        return value;
      }
    };
    const pageList = ctx.entryText("visio/pages/pages.xml");
    if(!/<(?:\w+:)?Pages[\s>]/.test(pageList)) throw new Error("That Visio package has no readable page list.");
    const pageRels = relationships(ctx, "visio/pages/pages.xml");
    const pages = kids(kid(Odf.parseXml(pageList), "Pages"), "Page");
    if(!pages.length) throw new Error("That Visio file has no pages.");
    if(pages.length > 200) throw new Error("That Visio file has more than 200 pages.");
    const palette = { 0: "#000000", 1: "#ffffff", 2: "#ff0000", 3: "#00ff00", 4: "#0000ff" };
    const doc = kid(Odf.parseXml(ctx.entryText("visio/document.xml")), "VisioDocument");
    kids(kid(doc, "Colors"), "ColorEntry").forEach(item => {
      if(/^#[0-9a-f]{6}$/i.test(attr(item, "RGB"))) palette[attr(item, "IX")] = attr(item, "RGB");
    });
    const styleMap = {};
    kids(kid(doc, "StyleSheets"), "StyleSheet").forEach(item => { styleMap[attr(item, "ID")] = item; });
    const masters = {};
    const masterList = kid(Odf.parseXml(ctx.entryText("visio/masters/masters.xml")), "Masters");
    const masterRels = relationships(ctx, "visio/masters/masters.xml");
    let totalNodes = 0, skipped = 0, vectors = 0, pictures = 0, texts = 0;
    let vectorChars = 0, textChars = 0;
    kids(masterList, "Master").forEach(master => {
      const rel = kid(master, "Rel");
      const part = masterRels[attr(rel, "r:id")];
      if(!part) return;
      const content = kid(Odf.parseXml(ctx.entryText(part)), "MasterContents");
      const shape = kids(kid(content, "Shapes"), "Shape")[0];
      if(!shape) return;
      const byId = {};
      const collect = (node, depth) => {
        if(depth > 40) throw new Error("That Visio master is nested too deeply.");
        if(++totalNodes > 20000) throw new Error("That Visio file contains too many shapes.");
        byId[attr(node, "ID")] = node;
        kids(kid(node, "Shapes"), "Shape").forEach(child => collect(child, depth + 1));
      };
      collect(shape, 0);
      masters[attr(master, "ID")] = { shape, byId, part };
    });

    const slides = pages.map((page, pageIndex) => {
      const path = pageRels[attr(kid(page, "Rel"), "r:id")];
      if(!path) throw new Error("A Visio page points outside its package or is missing.");
      const content = kid(Odf.parseXml(ctx.entryText(path)), "PageContents");
      if(!content) throw new Error("A Visio page is not readable.");
      const pageCells = cells(kid(page, "PageSheet"));
      const width = n(pageCells.PageWidth, 8.5), height = n(pageCells.PageHeight, 11);
      if(width <= 0 || height <= 0 || width > 1000 || height > 1000) throw new Error("That Visio page has invalid dimensions.");
      const ratio = width / height, slideRatio = 16 / 9;
      const map = ratio >= slideRatio
        ? { x: 0, y: (100 - 100 * slideRatio / ratio) / 2, w: 100, h: 100 * slideRatio / ratio }
        : { x: (100 - 100 * ratio / slideRatio) / 2, y: 0, w: 100 * ratio / slideRatio, h: 100 };
      const paths = [], boxes = [], names = [];
      const appendVector = markup => {
        vectorChars += markup.length;
        if(vectorChars > 16 * 1024 * 1024) throw new Error("That Visio vector layer is larger than 16 MB.");
        paths.push(markup);
      };
      function render(shape, parent, master, depth){
        if(depth > 40 || ++totalNodes > 20000) throw new Error("That Visio drawing is too deeply nested or has too many shapes.");
        if(attr(shape, "Del") === "1") return;
        let source = path;
        if(attr(shape, "Master")) master = masters[attr(shape, "Master")];
        const base = master && (master.byId[attr(shape, "MasterShape")] || (attr(shape, "Master") ? master.shape : null));
        if(base) source = master.part;
        const inherited = {};
        for(const key of ["FillStyle", "LineStyle", "TextStyle"]){
          const style = styleMap[attr(shape, key) || attr(base, key)];
          Object.assign(inherited, cells(style));
        }
        const c = cells(shape, cells(base, inherited));
        const w = n(c.Width, 1), h = n(c.Height, 1);
        const transform = multiply(parent, matrix(c));
        const transformText = "matrix(" + transform.map(fmt).join(" ") + ")";
        const allSections = sections(shape, base);
        const fill = c.FillPattern === "0" ? "none" : styleColour(c.FillForegnd, palette, "none");
        const stroke = c.LinePattern === "0" ? "none" : styleColour(c.LineColor, palette, "#222222");
        const lineWidth = Math.max(0.002, n(c.LineWeight, 0.01));
        allSections.filter(section => section.name === "Geometry").forEach(section => {
          if(section.props.NoShow === "1") return;
          const parsed = geometry(section, w, h);
          skipped += parsed.unsupported;
          if(!parsed.d) return;
          appendVector('<path transform="' + transformText + '" d="' + parsed.d + '" fill="' +
            (section.props.NoFill === "1" ? "none" : fill) + '" stroke="' +
            (section.props.NoLine === "1" ? "none" : stroke) + '" stroke-width="' + fmt(lineWidth) + '"/>');
          vectors++;
        });
        const foreign = kid(shape, "ForeignData") || kid(base, "ForeignData");
        if(foreign){
          const part = kid(shape, "ForeignData") ? path : source;
          const rels = relationships(ctx, part);
          const image = rels[attr(kid(foreign, "Rel"), "r:id")];
          const bytes = image && ctx.entries[image];
          const ext = image && image.split(".").pop().toLowerCase();
          if(bytes && bytes.length < 8 * 1024 * 1024 && /^(png|jpg|jpeg|gif|bmp|webp)$/.test(ext)){
            const url = ctx.dataUrl(image);
            if(url){
              appendVector('<image transform="' + transformText + ' translate(0 ' + fmt(h) + ') scale(1 -1)" x="0" y="0" width="' + fmt(w) + '" height="' + fmt(h) + '" href="' + esc(url) + '"/>');
              pictures++;
            }
          } else skipped++;
        }
        const rawText = textOf(kid(shape, "Text") || kid(base, "Text")).replace(/\r\n?/g, "\n").trim();
        textChars += rawText.length;
        if(textChars > 2 * 1024 * 1024) throw new Error("That Visio drawing has more than 2 MB of text.");
        if(rawText && boxes.length >= 400) skipped++;
        if(rawText && boxes.length < 400){
          const corners = [point(transform, 0, 0), point(transform, w, 0), point(transform, 0, h), point(transform, w, h)];
          const x = Math.min(...corners.map(p => p.x)), right = Math.max(...corners.map(p => p.x));
          const y = Math.min(...corners.map(p => p.y)), top = Math.max(...corners.map(p => p.y));
          const char = allSections.find(section => section.name === "Character");
          const para = allSections.find(section => section.name === "Paragraph");
          const cp = char && (char.rows[0] || Object.values(char.rows)[0]);
          const pp = para && (para.rows[0] || Object.values(para.rows)[0]);
          const charCells = cp && cp.props || {}, paraCells = pp && pp.props || {};
          const px = clamp(map.x + x / width * map.w, 0, 99), py = clamp(map.y + (height - top) / height * map.h, 0, 99);
          boxes.push({ id: "v" + pageIndex + "-" + boxes.length, text: rawText, html: esc(rawText).replace(/\n/g, "<br>"),
            x: px, y: py, w: clamp((right - x) / width * map.w, 1, 100 - px), h: clamp((top - y) / height * map.h, 1, 100 - py),
            size: clamp(n(charCells.Size, 1 / 6) / height * map.h, 0.5, 20),
            color: styleColour(charCells.Color, palette, "#000000"),
            bold: !!(n(charCells.Style) & 1), italic: !!(n(charCells.Style) & 2),
            align: ({ 0: "left", 1: "center", 2: "right", 3: "justify" })[paraCells.HorzAlign] || "left",
            font: charCells.Font || "", kind: "text" });
          names.push(rawText);
          texts++;
          if(Math.abs(n(c.Angle)) > 0.001) skipped++;
        }
        let nested = kids(kid(shape, "Shapes"), "Shape");
        let childTransform = transform;
        if(!nested.length && base){
          nested = kids(kid(base, "Shapes"), "Shape");
          const old = cells(base);
          if(n(old.Width) > 0 && n(old.Height) > 0){
            childTransform = multiply(transform, [w / n(old.Width), 0, 0, h / n(old.Height), 0, 0]);
          }
        }
        nested.forEach(child => render(child, childTransform, master, depth + 1));
      }
      kids(kid(content, "Shapes"), "Shape").forEach(shape => render(shape, [1, 0, 0, 1, 0, 0], null, 0));
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + fmt(width) + " " + fmt(height) +
        '"><g transform="translate(0 ' + fmt(height) + ') scale(1 -1)">' + paths.join("") + "</g></svg>";
      return { title: attr(page, "Name") || attr(page, "NameU") || "Page " + (pageIndex + 1), titleHtml: "", body: names.join("\n"), bodyHtml: "",
        layout: "blank", notes: "", tables: [], texts: boxes, builds: {},
        images: paths.length ? [{ id: "visio-" + pageIndex, src: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg), x: map.x, y: map.y, w: map.w, h: map.h }] : [] };
    });
    return { slides, vectors, pictures, texts, skipped };
  }

  function register(registry){
    registry.register({ id: "visio-vsdx", app: "slides", label: "Visio drawing", exts: ["vsdx"],
      run(ctx){
        const parsed = read(ctx), A = root.App;
        const meta = A.files.create("deck", String(ctx.name).replace(/\.[^.]+$/, ""), {
          accent: "#c43e1c", theme: "crown", index: 0, transition: "none", numbers: false,
          master: { bg: "#ffffff", ink: "#000000", font: "", title: 100, body: 100 }, layouts: {}, slides: parsed.slides
        });
        A.apps.slides.open(meta.id);
        A.toast("Imported " + parsed.slides.length + " Visio pages — editable text and a vector layer" +
          (parsed.skipped ? "; " + parsed.skipped + " unsupported items skipped or simplified" : ""));
        return meta;
      }
    });
  }
  const api = { read, register, resolve, geometry };
  if(root && root.App){
    root.App.formats = root.App.formats || {};
    root.App.formats.vsdx = api;
    if(root.App.importers) register(root.App.importers);
  }
  if(typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : null);
