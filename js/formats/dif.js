(function(root){
  "use strict";

  /* Software Arts DIF: the TABLE/VECTORS/TUPLES/DATA header is followed by
     typed two-line records, with BOT starting a row and EOD ending the file.
     The numeric V field is the stored result, not an executable formula. */
  const Legacy = typeof module === "object" && module.exports
    ? require("./legacy-sheets.js") : root.App.formats.legacySheets;

  function pair(line){
    const match = /^\s*(-?\d+)\s*,\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?)\s*$/.exec(line || "");
    if(!match || !Number.isFinite(Number(match[2]))) throw new Error("That DIF record is not readable.");
    return { type: Number(match[1]), value: Number(match[2]) };
  }

  function quoted(line){
    const text = String(line || "");
    if(text[0] !== '"' || text[text.length - 1] !== '"') throw new Error("That DIF string is not quoted.");
    return text.slice(1, -1).replace(/""/g, '"');
  }

  function read(source){
    source = String(source || "");
    if(source.length > 24 * 1024 * 1024) throw new Error("That DIF text is larger than 24 MB.");
    const lines = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
    let at = 0;
    const headers = {};
    let ready = false;
    while(at < lines.length){
      const name = lines[at++].trim().toUpperCase();
      if(!name) continue;
      const value = pair(lines[at++]);
      const text = quoted(lines[at++]);
      if(name === "TABLE" || name === "VECTORS" || name === "TUPLES") headers[name] = { value, text };
      if(name === "DATA"){ ready = true; break; }
      if(at > 3000) throw new Error("That DIF header has too many records.");
    }
    if(!ready || !headers.TABLE || !headers.VECTORS || !headers.TUPLES){
      throw new Error("That file is not a DIF spreadsheet.");
    }
    const cells = {};
    let row = -1, col = 0, ended = false, skipped = 0, errors = 0;
    while(at < lines.length){
      if(!lines[at].trim()){ at++; continue; }
      const record = pair(lines[at++]);
      const content = lines[at++];
      if(content == null) throw new Error("That DIF data record is truncated.");
      if(record.type === -1){
        const marker = content.trim().toUpperCase();
        if(marker === "EOD"){ ended = true; break; }
        if(marker !== "BOT") throw new Error("That DIF file has an unknown row marker.");
        row++; col = 0;
        continue;
      }
      if(row < 0) throw new Error("That DIF file has data before its first row.");
      let value;
      if(record.type === 1) value = quoted(content);
      else if(record.type === 0){
        const flag = content.trim().toUpperCase();
        if(flag === "V") value = String(record.value);
        else if(flag === "TRUE" || flag === "FALSE") value = flag;
        else if(flag === "NA"){ value = "#N/A"; errors++; }
        else if(flag === "ERROR"){ value = "#VALUE!"; errors++; }
        else throw new Error("That DIF file has an unknown value type.");
      } else throw new Error("That DIF file has an unknown record type.");
      if(row >= Legacy.MAX_ROWS || col >= Legacy.MAX_COLS) skipped++;
      else if(value !== "") cells[Legacy.refOf(row, col)] = value;
      col++;
      if(row > 2000000 || col > 100000) throw new Error("That DIF file has too many records.");
    }
    if(!ended) throw new Error("That DIF file has no end-of-data marker.");
    return { tabs: [Legacy.buildSheet(headers.TABLE.text || "Sheet1", cells, {}, [])], skipped, errors };
  }

  function register(registry){
    registry.register({
      id: "dif", app: "sheets", label: "Data Interchange Format", exts: ["dif"],
      run(ctx){
        const parsed = read(ctx.text());
        return Legacy.openWorkbook(parsed.tabs, ctx.name,
          "cell values; DIF carries no live formulas or formatting" +
          (parsed.skipped ? "; " + parsed.skipped + " cells beyond the grid skipped" : ""));
      }
    });
  }
  const api = { read, register };
  if(root && root.App){
    root.App.formats = root.App.formats || {};
    root.App.formats.dif = api;
    if(root.App.importers) register(root.App.importers);
  }
  if(typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : null);
