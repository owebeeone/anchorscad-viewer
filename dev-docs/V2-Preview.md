# AnchorSCAD Browser V2 local preview

This implementation stays in the existing viewer checkout on main. It adds a second entry, viewer-owned code, development tooling, tests and documentation. V1 remains the default. The combined Runner gallery and neighbouring Gryth, GRIP, Glial, Glade and Chopstitch sources are read-only inputs. No gallery regeneration, dependency publication, remote service or default switch is part of this work.

Start with [local setup and development assistance](Phase1.md). Set `ANCHORSCAD_GALLERY` to the combined Runner output directory and run `npm run dev:v2`. Open [the desktop preview](http://127.0.0.1:5279/v2/). The regular preview binds IPv4 loopback and does not start Glade.

## Try these comparisons

- Choose **Open Box Cylinder**, then open **☰ → Viewers → GLB → Open beside**. Move the camera, switch one part to default physical, and try Save and Snapshot. Save keeps the displayed file's original bytes. Snapshot renders that pane's canvas.
- Search for **Esp32S31**. The arrow beside a result opens it on another desktop. Open GLB or 3MF, choose Components and search for SW1. Expand connector and pin header with search cleared to hide both headers and restore one. Use the group selector to compare ontology, assembly and materials.
- Duplicate a Paths pane on a bevelled box and select different profile layers. Follow a segment to Python source. Python fetches the recorded GitHub revision when needed, with preference for any gallery copy. GitHub access requires connectivity.
- Compare BanisterBracket left and right in separate Generated SCAD panes. Graph and Runner log follow their own available files.
- The application menu lists all desktops and open views. In Settings, Reset all layouts retains selected examples and preferences. Forget removes an individual desktop. A second page starts with a snapshot of saved selections and keeps its edits in memory.

## Verification

Use Node 22.19 and Playwright Chromium. Set `PLAYWRIGHT_MODULE` to an installed Playwright entry module if it is outside this project. Run from the viewer directory.

```sh
npm run lint
npm test -- --run
npm run build -- --outDir node_modules/.v1-test-build
npm run build:v2
node scripts/preview-check.mjs
```

With the regular V2 development server running and the combined Core and Models gallery selected, run these scripts individually.

| Script under scripts/ | Coverage |
| --- | --- |
| desktop-check.mjs | Two desktops, isolated second window, A → B → A, theme and preferred-viewer reset, Forget, missing example and blocked IndexedDB |
| responsive-check.mjs | Emulated touch at 335, 390, 850 and 1440 CSS pixels, orientation changes, split limits, five WebGL disposal cycles, focus, native full screen and denied request |
| scene-check.mjs | GLB, STL and 3MF, one shared fetch, offline original downloads, orbit, independent PNG snapshots, named parts and reload |
| components-check.mjs | S31 in GLB and 3MF side by side, shared header visibility, partial state, SW1, independent minimisation and restore |
| files-check.mjs | Bundled, unpublished and recorded GitHub sources, line targets, failed and delayed loads, real SCAD files, Graph and logs |
| paths-check.mjs | JSON-only and legacy HTML examples, marker, pan, zoom, per-pane SVG and PNG downloads, linked source |

The GitHub response in the automated source and path tests is a fixture. A separate live BoxCylinder check loaded the recorded revision. The assisted development smoke test also exercises a part change on one of two GLB instances. Only the PNG zoom offset and the scene part parameter are editable through GRIP assistance. The separate JavaScript capability is described at pairing time.

## Limits before rollout

- The preview build uses the existing sibling libraries described in Phase1.md. Reproducible packaging outside this machine and reduction of the large entry chunk remain rollout work.
- Verification used Chromium on this Mac, including emulated touch. Physical mobile devices, Safari and Firefox remain unverified. The full gallery index is loaded, with representative models exercised. The browser has not rendered every example.
- Gryth retains empty presentation panes on close. Repeated adjacent comparisons now reuse the vacant group. The current-layout reset restores the default arrangement. Full screen expands into a dedicated left navigation column. Mixed or manually rearranged groups are retained to avoid hiding a viewer.
- Glial stores selection records and preferences. The Gryth document carries revision-bound pane parameters including camera and palette snapshots. This is a viewer-local choice for the preview. The tests cover normal restoration, missing resources, stale revisions and blocked storage. They do not simulate every interruption between the two storage engines.
- No production deployment or replacement of the current viewer. Visual sign-off and a rollback check are still needed before switching the default entry.
