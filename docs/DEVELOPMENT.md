# Developing OfficeHydra

OfficeHydra is plain HTML/CSS/JS in an Electron shell. There is no build step for the
renderer and no framework.

```bash
npm ci                  # install the lockfile exactly (or double-click build.cmd)
npm start              # run the app with one window
npm test               # node:test: ZIP/OOXML/PDF/ODF/formula/writer/migration/path/package tests
npm run package        # build the portable executable in dist/office/
npm run package:linux  # build the Linux x64 AppImage in dist/linux/
npm run installer      # build the per-user NSIS setup in dist/installers/office/
```

For a non-developer build, use [BUILDING.md](../BUILDING.md) and the double-click
`build.cmd`; it handles Node, dependencies, tests and both outputs.

See [AGENTS.md](../AGENTS.md) for the architecture and conventions,
[index.md](../index.md) for the file map and [wiki.md](../wiki.md) for the data model,
packaging notes and troubleshooting.

The README screenshots can be regenerated from a seeded scratch profile with:

```bash
OFFICEHYDRA_USER_DATA="$TEMP/oh-readme-shots" \
  npx electron desktop/capture-readme.js
```

This writes `docs/screenshots/{docs,sheets,slides,photos}.png`.
