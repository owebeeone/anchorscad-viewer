# AnchorSCAD Browser V2 preview

See [the current preview and verification guide](V2-Preview.md) for progress after the first gate.

The user requested implementation in the existing viewer on its primary branch with a localhost-only preview. Scope is viewer code, test and build tools, documentation and viewer dependencies only. No additional checkout or changes to sibling projects. The user requires unrestricted native Gryth debug controls in development and full opt-in Glade/MCP assistance in Phase 1. The [plan](AnchorSCAD-Browser-V2-Plan.md) and [specification](AnchorSCAD-Browser-V2.md) cover the later phases too. This gate covers Phase 1 only. The inspection panes are test tools using real Runner PNGs. Durable example selection, final downloads and resets are later work. Existing SceneViewer, PreviewThreeMFLoader, glbDepth and lockfile changes predate this implementation and are included only for baseline checks.

## Local setup

Use Node 22.19 or 24 and npm with the installed viewer dependencies. V1 retains its npm packages and default build. For this development preview the existing Chopstitch workspace at `../../chopstitch-wz` supplies private Gryth packages, GRIP builds, Glial, Glade declarations, Taut and React 19 through local Vite aliases. Use its existing built libraries and installed dependencies. The TypeScript configuration assumes this sibling layout. V2 production packaging still needs independently consumable dependencies before a default switch.

Set `ANCHORSCAD_GALLERY` to a Runner directory containing status.json and output, otherwise the adjacent anchorscad-browser/docs gallery is used. Run `npm run dev:v2` and visit http://127.0.0.1:5279/v2/. Use the Models search or Open Box Cylinder, then change part or zoom in one pane. The menu opens Settings, About and the native Gryth debug sidebar. The default V1 development command remains `npm run dev`.

## Opt-in development assistance

Run `npm run dev:debug` with the existing Glade debug binary, built client and installed glial-assistance-mcp bridge. Open http://127.0.0.1:5280/v2/. Override UI and Glade ports with ANCHORSCAD_UI_PORT and ANCHORSCAD_GLADE_PORT (defaults 5280 and 9299). Use the launcher's printed MCP stdio command and argument array in your host. Start it after the launcher and restart it on each new namespace. Enable assistance in the menu and accept or decline the named request. A paired agent can inspect GRIP, edit the PNG zoom offset or a 3D pane’s part selection and execute JavaScript with page privileges. Stop sharing revokes access. Closing the launcher stops the local services.

## Checks

Run `npm run lint`, `npm test -- --run`, `npm run build` then `npm run build:v2`. Use Playwright with Chromium installed, optionally setting PLAYWRIGHT_MODULE to the absolute path of the Playwright entry module. Run `node scripts/preview-check.mjs` with the combined gallery and `node scripts/debug/smoke.mjs` against a separate freshly launched debug preview. The latter automates pairing in its own browser and exercises a disconnect.
