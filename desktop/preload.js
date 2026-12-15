"use strict";

const { contextBridge, ipcRenderer } = require("electron");

/* The page only gets these things: it can ask for another app window, be told
   to open a file, learn that it's running on the desktop, keep automatic
   backups on disk (the renderer's own storage is too small for them), and save
   photo projects — which hold image data — as files beside those backups. No
   Node access reaches the UI. */

contextBridge.exposeInMainWorld("desktop", {
  isDesktop: true,
  platform: process.platform,
  openApp(appName, fileId){
    ipcRenderer.send("officehydra:open-app", { app: String(appName || ""), fileId: fileId || null });
  },
  /* The shell tells the one window which program tab to show (menu, a second
     launch, a hand-off from another feature). */
  onOpenApp(callback){
    ipcRenderer.on("officehydra:go-app", (event, payload) => callback(payload || {}));
  },
  /* A document link never navigates the app window. Only http(s) targets reach
     the system browser; the shell validates the scheme again. */
  openExternal(url){ return ipcRenderer.invoke("officehydra:open-external", String(url || "")); },
  onOpenFile(callback){
    ipcRenderer.on("officehydra:open-file", (event, fileId) => callback(fileId));
  },
  /* A document passed on the command line (an associated file double-click). */
  onOpenAssociated(callback){
    ipcRenderer.on("officehydra:open-associated", (event, payload) => callback(payload || {}));
  },
  backups: {
    save(payload){ return ipcRenderer.invoke("officehydra:backup-save", payload); },
    list(){ return ipcRenderer.invoke("officehydra:backup-list"); },
    read(name){ return ipcRenderer.invoke("officehydra:backup-read", String(name || "")); }
  },
  photos: {
    save(id, project){ return ipcRenderer.invoke("officehydra:photo-save", { id: String(id || ""), project }); },
    list(){ return ipcRenderer.invoke("officehydra:photo-list"); },
    read(id){ return ipcRenderer.invoke("officehydra:photo-read", String(id || "")); },
    remove(id){ return ipcRenderer.invoke("officehydra:photo-remove", String(id || "")); },
    prune(ids){ return ipcRenderer.invoke("officehydra:photo-prune", Array.isArray(ids) ? ids.map(String) : []); },
    pin(id, pinned){ return ipcRenderer.invoke("officehydra:photo-pin", String(id || ""), pinned === true); }
  },
  /* BYOC connectors. The renderer never sees the credential: main holds it and
     performs the request, so no token can reach a document or a console log. */
  connectors: {
    read(){ return ipcRenderer.invoke("officehydra:connector-read"); },
    save(payload){ return ipcRenderer.invoke("officehydra:connector-save", payload || {}); },
    clear(){ return ipcRenderer.invoke("officehydra:connector-clear"); },
    verify(){ return ipcRenderer.invoke("officehydra:discord-verify"); },
    guilds(){ return ipcRenderer.invoke("officehydra:discord-guilds"); },
    channels(guildId){ return ipcRenderer.invoke("officehydra:discord-channels", String(guildId || "")); },
    send(payload){ return ipcRenderer.invoke("officehydra:discord-send", payload || {}); }
  },
  /* Slack-compatible / generic JSON webhooks. Same model as Discord: the URL
     stays in the main process and the renderer only names the action. */
  hooks: {
    read(){ return ipcRenderer.invoke("officehydra:webhook-read"); },
    save(payload){ return ipcRenderer.invoke("officehydra:webhook-save", payload || {}); },
    clear(){ return ipcRenderer.invoke("officehydra:webhook-clear"); },
    verify(){ return ipcRenderer.invoke("officehydra:webhook-verify"); },
    send(payload){ return ipcRenderer.invoke("officehydra:webhook-send", payload || {}); }
  },
  /* Email over the user's own SMTP server. Like the other connectors, the
     password stays in the main process and the renderer only names the action. */
  mail: {
    read(){ return ipcRenderer.invoke("officehydra:mail-read"); },
    save(payload){ return ipcRenderer.invoke("officehydra:mail-save", payload || {}); },
    clear(){ return ipcRenderer.invoke("officehydra:mail-clear"); },
    verify(){ return ipcRenderer.invoke("officehydra:mail-verify"); },
    send(payload){ return ipcRenderer.invoke("officehydra:mail-send", payload || {}); }
  },
  /* The audience window opens a second, read-only presenter window. */
  presenter: {
    open(){ return ipcRenderer.invoke("officehydra:presenter-open"); },
    close(){ return ipcRenderer.invoke("officehydra:presenter-close"); }
  },
  /* Real PDF export: the renderer builds the print page, the shell prints it. */
  pdf: {
    save(payload){ return ipcRenderer.invoke("officehydra:pdf-save", payload || {}); },
    importPages(){ return ipcRenderer.invoke("officehydra:pdf-import"); }
  },
  /* Excel import: the shell expands the .xlsx container and returns its XML. */
  xlsx: {
    pick(){ return ipcRenderer.invoke("officehydra:xlsx-pick"); }
  },
  /* PowerPoint import: same container trick, plus media as data URLs. */
  pptx: {
    pick(){ return ipcRenderer.invoke("officehydra:pptx-pick"); }
  },
  /* Word import: body XML, relationships and media expanded by the shell. */
  docx: {
    pick(){ return ipcRenderer.invoke("officehydra:docx-pick"); }
  },
  /* Every other format goes through one picker: the shell returns the file's
     bytes, or a ZIP container's named entries, and js/importers.js picks the
     reader. No path or file handle crosses the bridge. */
  formats: {
    pick(options){ return ipcRenderer.invoke("officehydra:format-pick", options || {}); }
  },
  /* Per-file snapshots on disk, newest ten. */
  versions: {
    save(id, data){ return ipcRenderer.invoke("officehydra:version-save", { id: String(id || ""), data }); },
    list(id){ return ipcRenderer.invoke("officehydra:version-list", String(id || "")); },
    read(id, name){ return ipcRenderer.invoke("officehydra:version-read", { id: String(id || ""), name: String(name || "") }); }
  }
});
