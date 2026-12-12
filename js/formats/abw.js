(function(root){
  "use strict";

  /* AWML is XML, including named paragraph/character styles and a base64 data
     section for embedded pictures. External entities and external pictures
     are never resolved. ZABW is the same XML under gzip compression. */
  const Odf = typeof module === "object" && module.exports
    ? require("./odf.js") : root.App.odf;
  const MAX_XML = 24 * 1024 * 1024;
  const MAX_IMAGE = 650 * 1024;
  const MAX_IMAGES = 3 * 1024 * 1024;
  const esc = value => String(value == null ? "" : value).replace(/&/g, "&amp;")
    .replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const local = node => String(node && node.name || "").split(":").pop();
  const attr = (node, name) => String(node && node.attrs && node.attrs[name] || "");
  const children = node => node && node.children || [];
  const textOf = node => local(node) === "#text" ? node.text || "" : children(node).map(textOf).join("");
  const props = value => {
    const out = {};
    String(value || "").split(";").forEach(part => {
      const colon = part.indexOf(":");
      if(colon !== -1) out[part.slice(0, colon).trim()] = part.slice(colon + 1).trim();
    });
    return out;
  };

  function walk(node, fn, depth){
    if((depth || 0) > 80) throw new Error("That AbiWord file is nested too deeply.");
    fn(node);
    children(node).forEach(child => walk(child, fn, (depth || 0) + 1));
  }

  function cssOf(p){
    const out = [];
    const colour = value => /^#?[0-9a-f]{6}$/i.test(value || "") ? "#" + value.replace(/^#/, "") : "";
    if(colour(p.color)) out.push("color:" + colour(p.color));
    if(colour(p.bgcolor)) out.push("background-color:" + colour(p.bgcolor));
    if(/^(normal|bold|[1-9]00)$/.test(p["font-weight"] || "")) out.push("font-weight:" + p["font-weight"]);
    if(/^(normal|italic)$/.test(p["font-style"] || "")) out.push("font-style:" + p["font-style"]);
    if(/^(?:underline|line-through|overline)(?: (?:underline|line-through|overline))*$/.test(p["text-decoration"] || "")){
      out.push("text-decoration:" + p["text-decoration"]);
    }
    if(/^(left|right|center|justify)$/.test(p["text-align"] || "")) out.push("text-align:" + p["text-align"]);
    if(/^\d+(?:\.\d+)?pt$/.test(p["font-size"] || "")){
      const size = Math.max(6, Math.min(96, parseFloat(p["font-size"])));
      out.push("font-size:" + size + "pt");
    }
    if(/^[\w ,'-]{1,80}$/.test(p["font-family"] || "")) out.push("font-family:" + p["font-family"]);
    return out.length ? ' style="' + esc(out.join(";")) + '"' : "";
  }

  function read(xml){
    xml = String(xml || "");
    if(xml.length > MAX_XML) throw new Error("That expanded AbiWord document is larger than 24 MB.");
    if(!/<(?:\w+:)?abiword(?:\s|>)/i.test(xml)) throw new Error("That file is not an AbiWord document.");
    const document = Odf.parseXml(xml);
    const doc = children(document).find(node => local(node) === "abiword");
    if(!doc) throw new Error("That AbiWord document has no readable root.");
    const styles = {}, data = {}, listTypes = {};
    let skipped = 0, imageBytes = 0, blocks = 0;
    walk(doc, node => {
      if(local(node) === "s") styles[attr(node, "name")] = { p: props(attr(node, "props")), parent: attr(node, "basedon") };
      if(local(node) === "l") listTypes[attr(node, "id")] = { type: attr(node, "type"), start: attr(node, "start-value") };
      if(local(node) !== "d") return;
      const mime = attr(node, "mime-type").toLowerCase();
      const value = textOf(node).replace(/\s/g, "");
      const size = Math.floor(value.length * 3 / 4);
      if(!/^image\/(png|jpeg|gif|webp|bmp)$/.test(mime) || !/^[a-z0-9+/]*={0,2}$/i.test(value) ||
          size > MAX_IMAGE || imageBytes + size > MAX_IMAGES){ skipped++; return; }
      if(attr(node, "base64") === "no"){ skipped++; return; }
      imageBytes += size;
      data[attr(node, "name")] = "data:" + mime + ";base64," + value;
    });
    function style(node){
      const chain = [];
      let key = attr(node, "style");
      while(key && styles[key] && chain.length < 16 && !chain.includes(key)){
        chain.push(key); key = styles[key].parent;
      }
      let out = {};
      chain.reverse().forEach(name => Object.assign(out, styles[name].p));
      return Object.assign(out, props(attr(node, "props")));
    }
    function inline(node, depth){
      if((depth || 0) > 60) throw new Error("That AbiWord content is nested too deeply.");
      return children(node).map(child => {
        const name = local(child);
        if(name === "#text") return esc(child.text);
        if(name === "br") return "<br>";
        if(name === "tab") return " \u00a0 ";
        if(name === "image"){
          const src = data[attr(child, "dataid")];
          if(!src){ skipped++; return ""; }
          const p = style(child);
          const width = Odf.lengthPx(p.width), height = Odf.lengthPx(p.height);
          return '<img src="' + src + '"' + (width ? ' width="' + Math.min(1600, width) + '"' : "") +
            (height ? ' height="' + Math.min(1600, height) + '"' : "") + ' alt="">';
        }
        if(name === "field"){
          if(attr(child, "type") === "list_label") return "";
          skipped++; return inline(child, (depth || 0) + 1);
        }
        if(name === "bookmark") return "";
        if(name === "a"){
          const href = attr(child, "xlink:href") || attr(child, "href");
          const content = inline(child, (depth || 0) + 1);
          return /^(https?:\/\/|mailto:|#[\w.-]+)/i.test(href)
            ? '<a href="' + esc(href) + '">' + content + "</a>" : content;
        }
        let content = inline(child, (depth || 0) + 1);
        const p = style(child);
        if(p["text-position"] === "superscript") content = "<sup>" + content + "</sup>";
        if(p["text-position"] === "subscript") content = "<sub>" + content + "</sub>";
        if(/bold|[6-9]00/.test(p["font-weight"] || "")) content = "<b>" + content + "</b>";
        if(p["font-style"] === "italic") content = "<i>" + content + "</i>";
        if(/underline/.test(p["text-decoration"] || "")) content = "<u>" + content + "</u>";
        if(/line-through/.test(p["text-decoration"] || "")) content = "<s>" + content + "</s>";
        const css = cssOf(p);
        return css ? "<span" + css + ">" + content + "</span>" : content;
      }).join("");
    }
    function paragraph(node){
      blocks++;
      const heading = /heading\s*([1-6])/i.exec(attr(node, "style"));
      const tag = heading ? "h" + heading[1] : "p";
      return "<" + tag + cssOf(style(node)) + ">" + (inline(node) || "<br>") + "</" + tag + ">";
    }
    function table(node, depth){
      const rows = {};
      children(node).filter(child => local(child) === "cell").forEach(cell => {
        const p = props(attr(cell, "props"));
        const row = Math.max(0, parseInt(p["top-attach"], 10) || 0);
        const col = Math.max(0, parseInt(p["left-attach"], 10) || 0);
        if(row > 1000 || col > 100){ skipped++; return; }
        const rowspan = Math.max(1, Math.min(100, (parseInt(p["bot-attach"], 10) || row + 1) - row));
        const colspan = Math.max(1, Math.min(100, (parseInt(p["right-attach"], 10) || col + 1) - col));
        (rows[row] || (rows[row] = [])).push({ col, html: "<td" +
          (rowspan > 1 ? ' rowspan="' + rowspan + '"' : "") +
          (colspan > 1 ? ' colspan="' + colspan + '"' : "") + ">" + body(cell, depth + 1) + "</td>" });
      });
      blocks++;
      return "<table><tbody>" + Object.keys(rows).sort((a, b) => Number(a) - Number(b)).map(row =>
        "<tr>" + rows[row].sort((a, b) => a.col - b.col).map(cell => cell.html).join("") + "</tr>").join("") + "</tbody></table>";
    }
    function body(node, depth){
      if((depth || 0) > 30) throw new Error("That AbiWord table is nested too deeply.");
      let html = "", list = "", listId = "";
      const close = () => { if(list){ html += "</" + list + ">"; list = ""; listId = ""; } };
      children(node).forEach(child => {
        const name = local(child);
        if(name === "p" && attr(child, "listid") && attr(child, "listid") !== "0"){
          const id = attr(child, "listid");
          const p = style(child);
          const definition = listTypes[id] || {};
          const code = definition.type === undefined ? -1 : Number(definition.type);
          const numbered = code >= 0 && code < 5 || code >= 0x80 && code < 0xff;
          const type = /number|decimal|roman|alpha/i.test(p["list-style"] || "") || numbered ? "ol" : "ul";
          if(list !== type || id !== listId){
            close();
            const marker = ({ 1: "a", 2: "A", 3: "i", 4: "I" })[code];
            const start = Math.min(1000000, Math.max(1, parseInt(definition.start, 10) || 1));
            html += "<" + type + (type === "ol" && marker ? ' type="' + marker + '"' : "") +
              (type === "ol" && start > 1 ? ' start="' + start + '"' : "") + ">";
            list = type; listId = id;
          }
          blocks++; html += "<li>" + (inline(child) || "<br>") + "</li>";
        } else {
          close();
          if(name === "p") html += paragraph(child);
          else if(name === "table") html += table(child, depth || 0);
          else if(name === "section"){
            if(attr(child, "type") && attr(child, "type") !== "doc"){ skipped++; return; }
            html += body(child, (depth || 0) + 1);
          } else if(name === "pbr") html += '<hr>';
          else if(!["#text", "metadata", "rdf", "history", "styles", "lists", "data", "pagesize", "ignoredwords"].includes(name)) skipped++;
        }
      });
      close();
      return html;
    }
    const html = body(doc, 0);
    if(!blocks) throw new Error("That AbiWord document has no readable paragraphs or tables.");
    return { html, blocks, skipped, imageBytes };
  }

  async function unpack(bytes){
    const input = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
    if(input[0] !== 0x1f || input[1] !== 0x8b) return new TextDecoder().decode(input);
    if(typeof DecompressionStream === "function"){
      const reader = new Blob([input]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
      let size = 0;
      const chunks = [];
      while(true){
        const item = await reader.read();
        if(item.done) break;
        size += item.value.length;
        if(size > MAX_XML){ await reader.cancel(); throw new Error("That expanded AbiWord document is larger than 24 MB."); }
        chunks.push(item.value);
      }
      const data = new Uint8Array(size);
      let at = 0;
      chunks.forEach(chunk => { data.set(chunk, at); at += chunk.length; });
      return new TextDecoder().decode(data);
    }
    if(typeof require === "function") return require("node:zlib").gunzipSync(input, { maxOutputLength: MAX_XML }).toString("utf8");
    throw new Error("Compressed AbiWord import is unavailable in this browser.");
  }

  function register(registry){
    registry.register({ id: "abiword", app: "docs", label: "AbiWord", exts: ["abw", "zabw"],
      async run(ctx){
        const parsed = read(await unpack(ctx.bytes));
        const A = root.App;
        const meta = A.apps.docs.createWith(parsed.html, String(ctx.name).replace(/\.[^.]+$/, ""));
        A.toast("Imported AbiWord document" + (parsed.skipped ? " — " + parsed.skipped + " unsupported items skipped" : ""));
        return meta;
      }
    });
  }
  const api = { read, unpack, register };
  if(root && root.App){
    root.App.formats = root.App.formats || {};
    root.App.formats.abw = api;
    if(root.App.importers) register(root.App.importers);
  }
  if(typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : null);
