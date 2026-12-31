# AnchorSCAD Browser V2 — Gryth desktop specification

**Status** — Proposed for review. Applies to the web application in `anchorscad-viewer`. The gallery stays a static site backed by Runner’s existing index and files. No changes to Runner, the native desktop viewer, the published browser snapshot, Gryth, GRIP, Glial or Chopstitch are assumed.

## What the user can do

Open the ESP32-S31 once. Put the GLB on the left and a second GLB on the right. Hide the headers on the left, isolate the ground plane on the right, and orbit either view independently. Minimise each Components tool to inspect the board. Replace the right view with the physical 3MF, or put Paths beside it. Switch desktops to inspect another model without losing that comparison.

**One desktop owns one current model. Each viewer owns its own view of that model.** A model is one Runner example identified by gallery, module, shape class and example. A part is a choice of output within that example. A component is a logical item inside a loaded GLB or 3MF. These are three different selections.

| User action | Effect |
|---|---|
| Browse modules, search or filter errors | Change the navigation list. Keep the displayed example until a complete selection is made. |
| Open an example here | Replace the current model for this desktop in one transaction. Keep the layout, open viewer kinds and active pane. Reset part choices to Main and clear model-specific camera, component, path and log state. Selecting the same example again just reveals it. |
| Open in new desktop | [Create an independent desktop](#creating-and-switching-desktops) for the chosen example. Keep the originating desktop unchanged. |
| Open a format | Reveal the last used matching viewer on this desktop, or open a new tab. A format picker must also offer **Open beside**. |
| Duplicate right / Duplicate below | From the viewer toolbar create a new viewer tab in a new pane, even from the only tab in a group. Initially copy the current view by value, including part, camera or path layer. Further changes are independent. Moving an existing tab keeps its ID. |
| Choose Main or a named part | Only that viewer changes. A sibling may compare Main with `default_physical`. Show the part in the title and use it for downloads. |
| Close a viewer | Retire its auxiliary tools and release its resources. Closing the last viewer leaves the model selected and the format launcher available. |

**Placement commands.** The viewer menu offers **Duplicate right**, **Duplicate below** and **Duplicate as tab**. Open beside also creates a new instance of the chosen format. Preflight the target rectangle against Gryth’s pane minima, disable directions that cannot fit with an explanation, and offer the tab alternative. Recheck at placement time. If placement fails, remove any provisional instance and restore focus and arrangement. Do not alter the original. In Gryth’s panel menu **Split right**, **Split below** and drag-to-edge relocate an existing tab with its identity intact. **Join tabs** regroups views. **Close view** removes one instance.

On first use, show the model browser and an empty view with a selection prompt. On first selection use the preferred first viewer, with PNG first in Automatic mode. When an open format is unavailable on a new example, retain its tab with an explanation and available alternatives. Never show a previous model under a new title.

## Application menu and desktop navigation

Use the Chopstitch application bar and large overlay as the interaction model. The bar shows **Open AnchorSCAD menu** (hamburger), the active desktop number and example title, and **Full screen**. Truncate long titles visually and expose the full module, shape and example to assistive technology. Keep the menu button reachable at every normal width. In full screen use **Restore** to get back to navigation.

### Overlay contents

Show these groups in order. The first two are always expanded. Use disclosures for longer lists of tools. Label the current desktop and view even when two desktops show the same example.

| Group | Controls and behaviour |
|---|---|
| Browse | **Models** and **Errors** reveal or restore the corresponding navigation tab on the current desktop. Show the error count once known. While loading show progress, and on index failure show the error and **Retry**. Keep desktop navigation, Settings and About available. |
| Desktops | **New desktop** followed by every allocated desktop in numeric order. Each row shows e.g. **Desktop 2 · BoxCylinder · default**, with the module on a second line. Mark the active row with a check and `aria-current`. Include empty desktops labelled **Choose an example** and desktops with no visible windows. Selecting a row switches directly to it. |
| Open views | List this desktop’s viewer instances with their format, part or stream where relevant, instance number and minimised state. Selecting one restores, activates and focuses that exact tab. With no views, point to Viewers or Models. |
| Viewers | **PNG**, **STL**, **GLB**, **3MF**, **Paths**, **Graph**, **Python source**, **Generated SCAD** and **Runner log**. Each primary action reveals the last active matching view or opens one. Offer **Open beside** and **New tab** for independent comparisons. Disable unavailable commands with a reason. |
| Desktop | **Full screen**, **Reset current layout** and **Forget this desktop…**. Reset restores the current responsive variant’s default arrangement with existing views, selections and example intact. Confirm Forget by desktop number and title, explain the loss of saved views and offer Cancel first. |
| Settings and help | **Settings** opens the standard Gryth settings panel with AnchorSCAD preferences. **About AnchorSCAD** opens the manual welcome panel without a timer. |
| Debug (development only) | **Show Gryth debug panel** closes the overlay, opens Gryth’s native debug sidebar and exposes its full launcher and commands. Provide a way back to the application sidebar. In the dedicated debug launch also show [Assistance](#glade-and-mcp-assistance) and connection status. Omit the group and disable debug sidebar access in production. |

Derive availability from the active example’s resources across all parts. Start fresh viewers on Main. If only named parts exist, open the part selector with a missing Main explanation. Automatic mode prefers formats with an example-level file before formats requiring a part choice. Reveal preserves an existing viewer’s part. If no example is selected, keep Browse available and explain why viewers are disabled. Use the [placement rules](#what-the-user-can-do) for Open beside relative to the active viewer. If there is no suitable neighbour, offer New tab. Keep part selection, Save, Snapshot and Components in their owning panes. These application rules do not constrain the native development debug panel.

### Creating and switching desktops

1. **Open here** is the normal example action in Models and Errors. Beside each complete example offer **Open in new desktop** through an accessible row button or overflow menu. For a shape with multiple examples require a choice first. A module-only error cannot open an example. Show existing desktop numbers as direct switch actions for examples already open.
2. **Open in new desktop** captures the clicked example’s full identity. Allocate a fresh independent desktop, select that example and focus its initial viewer. Opening the same example twice is intentional. Never redirect to an existing copy or copy the source desktop’s filters, camera or parts.
3. **New desktop** from the overlay allocates a desktop with Models focused and no selection. The first selection here or on a new desktop opens the preferred available viewer. The proposed default order is PNG, GLB, 3MF, STL, Paths, Graph, Python source, generated SCAD and Runner log. If none is available show the selected example with its diagnostics and a return to Models.
4. Use an unallocated Gryth slot or add one through the desktop API. An allocated desktop without a visible viewer is still occupied. Guard against double activation. If capacity is exhausted, explain how to switch or forget a desktop. On creation failure roll back the provisional desktop and restore the caller. A file failure after selection belongs to the new pane and offers Retry.
5. **Switch** restores the target layout, last active tab and focus without reselecting its example. When all views are minimised, leave them minimised and expose Open views. With no tabs left focus the menu button. Retain the originating desktop unchanged. Persist the active desktop through Gryth and restore it on reload, falling back to the lowest surviving number.
6. **Forget** follows the [retirement rules](#glial-persistence). On success switch to the most recently visited surviving desktop, falling back to the lowest number. Forgetting the last one opens a fresh empty desktop. On failed retirement keep the original available and report the error. Forget never deletes gallery files.

### Settings, input and shell integration

Use Gryth’s Settings plugin for theme, UI scale and font scale. Add an AnchorSCAD section with **Show on startup** shared with the splash and **Preferred first viewer** (Automatic or a viewer from the menu). Store these preferences once per gallery in Glial under the existing writer policy. Unknown or unavailable preferences use the default order. Changing the preference affects future first opens only. Do not persist overlay, disclosure or debug visibility.

Use a labelled modal dialog with a visible close button, focus containment and inactive background. Open by click, tap, Enter or Space. Focus the current desktop row on open and scroll it into view only if needed. Tab and Shift+Tab traverse controls, Enter or Space activates them. Escape, Close or a backdrop click dismisses and returns focus to the opener. Escape cancels a nested confirmation first. Successful navigation closes the overlay and focuses the destination. Keep Full screen within the initiating gesture. On narrow screens use a single scrollable column with a reachable close button, touch targets and no hover-only actions. Resizing an open menu preserves focus and does not rearrange the desktop.

Follow Chopstitch’s `src/tools/ApplicationNavigation.tsx`, `Projects.tsx`, `ChopstitchSettings.tsx` and `boot.tsx`. Register navigation and sidebar content through the shell. Use one transient GRIP value for overlay visibility. Read Gryth’s `DESKTOP_LIST`, `DESKTOP_WINDOWS` and current desktop alongside Glial selection records. Route switching through `DESKTOP_CURRENT_TAP`, viewer launches through `DESKTOP_OPEN_TOOL` and layout reset through `RESPONSIVE_ACTIONS`. Set `allowDebugSidebar` from `import.meta.env.DEV` and use `SIDEBAR_OPEN_TAP` and `DESKTOP_DEBUG_SIDEBAR_TAP` to show Gryth’s debug sidebar in development. Share application commands and availability checks across the normal sidebar, row menus and keyboard actions. Never infer allocated desktops solely from visible windows.

### Shell command boundaries

- **Development debug mode** exposes all tools and actions that Gryth makes available. Developers can inspect and exercise states the application would normally prevent, including launching registered tools without viewer context and using native desktop controls. Apply no AnchorSCAD filters, instance limits, redirects or Forget prompts to these commands. Debug does not require registering additional tools. Provide a return to normal navigation.
- **Normal navigation** in either build uses New desktop and confirmed Forget, including the collapsed sidebar. Replace or suppress native Add and Remove empty desktop controls here only. Switching and closing tabs never retire a desktop. Normal launches respect viewer ownership, singleton reveal and log stream selection.
- **Production** omits the debug menu, switch and activation routes. A saved development session or URL cannot enable them.
- **Reset current layout** in the menu or panel actions resets only this desktop’s active variant via `RESPONSIVE_ACTIONS.reset()`. **Reset all layouts** in Settings deliberately discards every desktop arrangement and viewer state in this gallery, including inactive variants. Explain the scope before clearing, offer Cancel and confirm by name. Keep the standard appearance controls. Wrap or replace the stock reset action in the viewer so its scope is clear and no unlabeled alternative remains.
- After global reset rebuild each allocated desktop from its saved example with Models and a fresh first viewer using the normal first-open rules. Empty desktops show the picker. Focus the lowest numbered survivor. Preserve theme, preferences, saved example identities and gallery files. Keep retired desktops absent. Before clearing Gryth layout data, quiesce saves and durably record a new gallery layout generation and the surviving desktop identities in Glial. Refuse the durable reset if that write fails. On interrupted reload ignore all earlier layout entries and view snapshots, including part parameters, and repeat initial layout creation until saved. Scope Gryth’s entry to that generation. Never invoke a clearing reload before recording recovery state. In isolated or memory-only sessions reset only the current session and state that limitation.

### Glade and MCP assistance

Follow Chopstitch’s development workflow. The local Gryth sidebar works in ordinary development without Glade. Only **development plus explicit assistance mode** loads the bridge integration. Opening the sidebar never shares a session.

1. **Launch.** Provide `npm run dev:debug` to start the viewer and a local Glade node together on loopback with configurable ports, an isolated browser origin and a fresh namespace per launch. Print the viewer URL, current `/__assistance/config` URL and matching Glade schema path. Stop both services on launcher exit. Normal development and the production site require neither service.
2. **Connect.** Start the MCP host after the launcher. The host starts the existing `glial-assistance-mcp` stdio server with that configuration URL and schema. Both the browser supplier and MCP server connect to the same Glade node. Document the host configuration using resolved local paths. Restart the bridge after a launcher restart.
3. **Pair.** In Debug choose **Enable assistance** to advertise this tab. Show the requesting agent and capabilities with **Accept pairing** and **Decline**. Until accepted, discovery grants no access to viewer data or commands. While paired, keep status and **Stop sharing** reachable outside the overlay, including compact and full-screen layouts. Stop sharing revokes access immediately.
4. **Inspect.** Expose the viewer’s GRIP state through the existing supplier and provider contracts. Distinguish desktop, example and viewer instance so an agent can inspect e.g. two GLBs independently. Route supported scalar edits through existing controllers. Derived values remain read-only through the state interface. Explain before acceptance that the bridge can also execute JavaScript with the page’s privileges. Pairing is independent of local debug tool visibility.
5. **Recover.** Permit same-tab reload resumption only when the existing bridge verifies continuity in the same namespace. Require new approval on a new tab, either service restart or uncertain ownership. Never persist grants as viewer preferences. Report disconnection, keep local viewing available and never automatically repeat an edit with an unknown outcome.

Use Chopstitch’s README section “Development debugging”, `src/main.tsx`, `src/debug/assistanceMount.tsx` and the bridge README as references. Keep the config route and assistance imports out of production. The bridge currently uses workspace dependencies. Verify a compatible local setup before wiring it in. No bridge publication, external repository changes or separate Reporter issue tracker are required for this design.

## Desktop and plugin inventory

Follow Chopstitch’s composition pattern. Register **one AnchorSCAD application plugin** with the following Gryth tools, plus Gryth’s Settings plugin for appearance. These are proposed stable tool IDs. A plugin is the registration unit. A tool can have many tab instances. PNG, STL, 3MF and GLB remain individually launchable even where they share rendering code.

| Plugin and tool | Instances and placement | Existing implementation and V2 responsibility |
|---|---|---|
| AnchorSCAD · `anchorscad.models` | One per desktop, navigation | [ModuleBrowser](../src/components/ModuleBrowser.tsx). Modules, shapes, examples, search, error filter and open-on-desktop actions. |
| AnchorSCAD · `anchorscad.errors` | One per desktop, navigation tab | [ErrorBrowser](../src/components/ErrorBrowser.tsx). Navigate to failing examples. Show module import failures even when no example exists. |
| AnchorSCAD · `anchorscad.png` | Repeatable, main | [PngViewer](../src/components/a_ui/PngViewer.tsx). Image, pan, zoom, fit and download. |
| AnchorSCAD · `anchorscad.stl` | Repeatable, main | [ThreeDViewer](../src/components/a_ui/ThreeDViewer.tsx). Geometry, local camera and controls. No component metadata assumed. |
| AnchorSCAD · `anchorscad.glb` and `anchorscad.3mf` | Each repeatable, main | [SceneViewer](../src/components/a_ui/SceneViewer.tsx). Separate loaders, local cameras, picking, visibility and a Components button. |
| AnchorSCAD · `anchorscad.components` | One optional floating palette **per GLB or 3MF tab** | Viewer-owned tool within the plugin. Open from its owner only, initially closed. No standalone entry in the application menu. |
| AnchorSCAD · `anchorscad.paths` | Repeatable, main | [SvgPathsViewer](../src/components/a_ui/SvgPathsViewer.tsx). Original geometry, sweep layers, profile position, construction, inspection and source links. |
| AnchorSCAD · `anchorscad.graph` | Repeatable, main | [SvgViewer](../src/components/a_ui/SvgViewer.tsx). Example graph SVG, zoom and download. |
| AnchorSCAD · `anchorscad.python` | Repeatable, secondary | [SourceCodeViewer](../src/components/a_ui/SourceCodeViewer.tsx). Revision-specific source, selected line and repository link. |
| AnchorSCAD · `anchorscad.scad` | Repeatable, secondary | [CodeViewer](../src/components/a_ui/CodeViewer.tsx). Generated SCAD for Main or this pane’s selected part. Display and save the same file. |
| AnchorSCAD · `anchorscad.log` | Repeatable, secondary, stream parameter | [ErrorLogViewer](../src/components/a_ui/ErrorLogViewer.tsx). Runner log offers available error and output streams. |
| AnchorSCAD · `anchorscad.about` | One application-level About panel | Reuse the [welcome content](../src/components/Splash.tsx) and repository list. |
| Gryth Settings · `settings` | Reuse the shell’s settings window | Theme, UI scale and font scale. Keep About and gallery information accessible from the shell. |

Replace the single [ModelDetailView](../src/components/ModelDetailView.tsx) tab switch with Gryth launch commands and tab chrome. Keep [PartSelector](../src/components/PartSelector.tsx), fit, camera controls and download inside each applicable viewer. The sidebar offers desktop switching, Models, Errors, open views and layout reset. A desktop title identifies the current shape and example. Titles such as **GLB 1 · Main** and **GLB 2 · Physical** distinguish duplicate windows and their tools.

### Loading, welcome and About

Default to **AnchorSCAD Dark** on first use, even with a light system preference. Match the [current page](../src/index.css) background `#111827`, body text `#d1d5db`, [header](../src/App.tsx) `#1f2937`, white title and existing accent colours across the Gryth shell, panels and menus. Apply the initial palette before mount and honour a saved theme once hydrated, without an intervening light shell. Offer the default again in Settings. Keep model colours independent of chrome. Preserve **AnchorSCAD Browser** as the page title and reuse [anchor-icon.svg](../anchor-icon.svg) for the favicon, loading screen, application bar, splash and About. Resolve the asset under the deployed base path.

Keep the delayed loading indicator (500 ms) until the shell mounts. The welcome splash and **About** share responsive, scrollable content with branding, a short guide to comparison views, source repository links and a list of loaded repositories. Show version and generation details when available. Loading the gallery must not depend on this panel.

Proposed default: show the welcome splash once per page load, with **Show on startup** enabled and remembered through Glial. Start its six-second dismissal timer when the index resolves, even if there are no repository names. On failure dismiss the automatic panel and expose Retry. Close or Escape dismisses immediately. Opening About from the shell cancels any auto-dismiss timer and leaves the panel open until dismissed. Return focus to the invoking control or the active view. Do not restore an open splash as desktop furniture.

### Python source and generated SCAD

Show Python source inside its own pane. Prefer a matching Runner source copy, otherwise fetch the exact published revision from GitHub on demand or use the legacy local path for unpublished files. Show provenance, line navigation, a GitHub link when available and Save. A segment in another file requires its own verified repository and path mapping. If unavailable, show the recorded location without opening an unrelated file. Never follow the module browsing cursor. SCAD instead loads the selected pane’s generated output.

### Example desktop

```text
Desktop 1 · ESP32-S31                              Open beside ▾   Full screen
┌─────────────────┬────────────────────────────┬─────────────────────────────┐
│ Models · Errors │ GLB 1 · Main               │ GLB 2 · Main                │
│                 │                            │                             │
│ Module filter   │   Board without headers    │    Ground plane isolated    │
│ Module          │                            │                             │
│   Shape         │   ┌─ Components · GLB 1 ┐  │                             │
│     Example     │   │ ☐ Pin header        │  │                             │
│                 │   │   ☐ J3   ☐ J4       │  │ [Components · GLB 2]       │
│                 │   └─────────────────────┘  │                             │
└─────────────────┴────────────────────────────┴─────────────────────────────┘
```

The left palette floats over its own view. The right one is minimised. Neither consumes a permanent fourth column.

### Wiring and lifetime

- Use the Gryth plugin API’s registry and shared GRIP runtime. Register root providers once. Seed instance state with fresh `tabTaps(tabId)` factories. Keep serializable tool parameters in `linkFields` where appropriate.
- Chopstitch wires followers to its single canvas. AnchorSCAD has several peer canvases. Resolve the current model by the **owning desktop ID** even for background tabs. No viewer or closable navigation panel owns the model. Closing the first GLB must leave the others functional.
- Wire Components to the viewer’s **tab ID**, never the frame, current keyboard focus, format name or model ID. Reuse a tool by owner and tool ID. Explicit splits must bypass any operation that finds and raises an existing instance.
- A tab survives docking, merging, minimising, responsive regrouping and desktop switching. Keep model-bound viewers on their own desktop and exclude them from sticky presentation across desktops. Retire logical state only on tab deletion. If a viewer moves to another desktop, adopt that desktop’s model, reset incompatible state and move or recreate its owned tool. Never carry a second model into the destination.

## Part selection inside each model viewer

Give each viewer its own **Part** selector when Runner supplies a distinct part resource for that tool. In the current gallery this includes PNG, STL, GLB, 3MF and generated SCAD. Put it in the pane toolbar, reachable in full screen and compact mode. No desktop-wide selector. Start new viewers on **Main**. Duplicating a viewer copies its current choice once. From then on each pane selects and remembers its own output.

- **Main** is the example-level file. It can include non-physical references such as anchors. **Default physical** is a separate Runner output. List all named parts supplied by Runner for this example, using the original keys for lookup and friendly labels for display.
- Each tool declares the Runner resource field it displays, such as `scad_file`. Offer selection if at least one named part has that field populated with a path different from Main, including when Main has no file. Determine availability per format. Disable a choice with no matching file and explain why. Hide the selector if Main is the only choice. Keep the selector reachable when Main is missing but a named part is available. Never substitute Main under a part label.
- Changing a part loads only the requesting pane’s file. Update its title, Save and Snapshot target where applicable, and, for GLB and 3MF, rebuild its component index for the new file. Clear stale picks and visibility filters in that pane. Component toggles affect the loaded scene only and never select a different part.
- A tool with only example-level resources needs no part selector. Currently that includes Paths, Python source, Graph and logs. Choosing a path or layer within one Paths document remains a separate control. A part change must never reload a sibling, reset its layer or scroll position, or retarget its source link.

## Component inspection

**Components** opens a moveable floating palette beside its owner, labelled with the viewer title. A second click raises or restores it. Minimise collapses it to an accessible control on that viewer. Closing the palette keeps the viewer’s visibility and selection. Hide the palette while its owner is not presented and restore its prior state when the owner returns. Two visible GLBs can have two palettes. On narrow screens use the same tool as a bounded overlay with a return-to-view button.

1. Prefer Ontology when available, with Assembly and Materials as alternative projections. With no annotations, use named assembly nodes and useful material names. Suppress redundant “default” levels. With no useful groups, disable Components and explain why.
2. Preserve multiple parentage. On S31, SW1 and SW2 belong to “push button” and to several nets. Show the category from the file, with the original term available if the UI uses a friendlier label. Track expansion by tree occurrence and visibility by logical component ID. Toggle a group over the union of its descendants, show mixed visibility, and update every occurrence. Guard against cycles. Natural-sort references such as R2 and R12.
3. Offer search, show/hide, isolate, show all and fit selection. Picking geometry highlights the matching rows and selecting a row highlights geometry. Keep the scroll position when any matching row is visible. Otherwise reveal one match. Display available label, value, footprint, side and pin-to-net data. Preserve unclassified geometry and treat anchors separately from board components.
4. A component may span several meshes or materials. Map each logical ID to all its rendered instances and maintain the reverse pick map. Keep placement identity for repeated assembly instances. Never infer component identity from colour, label or sibling order.

| Format | Source of truth |
|---|---|
| GLB | Read the selected scene’s `extras.anchorscad` with format `anchorscad.components/1`, ontology edges and node extras `component`, `label`, `data`. Traverse descendants. Preserve supplied normals, colours, opacity and the existing units and axis conversion. |
| 3MF | Read the model XML’s AnchorSCAD components namespace and `annotations`, `component`, `edge` and object component attributes by namespace URI. Resolve build items, component references and transforms. Preserve mixed colours and standalone anchor previews (the local draft in `PreviewThreeMFLoader.ts` is uncommitted). Keep metadata bindings through mesh construction. |
| STL | Show exactly the selected STL. Main may include anchor shells. Physical STLs exclude them. STL supplies no reliable component hierarchy. |

Every tab loads and downloads its own format. A missing or malformed ontology degrades to assembly inspection without breaking geometry. Never fetch GLB to decorate a 3MF or STL. The palette changes only the local presentation. **Save** returns the original model file.

## Save and Snapshot

Keep both [viewer controls](../src/components/a_ui/ViewerControls.tsx) available in each STL, GLB and 3MF pane, including full screen and compact layouts.

- **Save** downloads the original file for the pane’s selected Main or part output. Preserve its format and filename. Camera changes, highlights and component visibility never modify the file.
- **Snapshot** downloads a PNG of a freshly rendered frame from that pane’s canvas at its drawing-buffer resolution. Capture its current camera, zoom, visible components, highlighting and rendered anchors. Exclude toolbars, floating palettes, other panes and desktop chrome. Use the selected output’s filename stem and format, for example `BoxCylinder.glb_snap.png`. This works even when Runner supplied no PNG.
- **Save image** in the PNG viewer downloads Runner’s original PNG. In Paths, **Save SVG** and **Save PNG** export the displayed drawing with its current path, layer, view box and construction visibility.

**Reuse the loaded file.** For file-backed Save actions, share the original response as an immutable Blob before parsing, decoding or preparing a preview. Key it by gallery generation and resolved resource URL, including the revision for source files. A second pane requesting the same asset shares the in-flight fetch and cached bytes. Save an available Blob through a temporary object URL, then release that URL after the browser has taken the download. No additional network request is needed on a hit. Never rebuild a download from a rendered mesh or the modified 3MF preview.

Retain the exact Blob backing each loaded view, including text and hidden tabs, until its last consumer and pending download release it. Bound the unused cache and evict only unreferenced entries. Save reads the retained Blob directly, never refetching by URL. A gallery refresh can replace the cache entry for future loads without replacing a live handle. If bytes are lost, disable Save, explain why and offer Reload. Only enable Save for a replacement after displaying that replacement. Snapshot and Paths exports are generated locally from the current view.

Bind each operation to the initiating viewer and resource. Disable Snapshot until a frame is ready. If the viewer closes or changes resource before capture, cancel the pending capture. Show failures locally and allow retry. Never substitute another canvas, a blank frame or the gallery thumbnail.

## React and GRIP implementation rules

**Required for V2.** Use GRIP React for all reactive state, including transient UI state. No React or React DOM hooks, including `useState`, `useEffect`, `useMemo`, `useRef`, `useReducer`, `useCallback`, `useLayoutEffect`, `useContext` or `use`. Use `useGrip` and the other GRIP React bindings. Do not move state into class state, a wrapper hook or a mutable module singleton to evade the rule. React remains the renderer.

| Concern | Viewer implementation |
|---|---|
| Ownership | Group grips by gallery, desktop, viewer or transient gesture scope and document lifetime and persistence beside the declarations. Components resolve grips and handle grips. Only registration code wires producers. Keep pure model calculations independent of React. |
| Updates | Use atom taps for interaction state and function taps for derived values such as available formats. Render from `useGrip`. Write through handle `set` or `update`. Read the latest value through `get()` during move and release so batched notifications cannot lose the final position. |
| Editing | Use GRIP buffered fields for search, text and numbers. Lint raw editable text inputs and textareas. Preserve drafts, selection and caret across unrelated updates. Allow read-only displays and appropriate non-text controls. |
| Lifetimes | Use callback refs for DOM attachment, focus and measurement. Detach on replacement or null, including remounts. Give scoped taps ownership of loads, timers, subscriptions, observers and animation loops. Keep imperative renderer handles in the owning adapter. Stop work and dispose resources on teardown. |
| Gestures | Use Gryth gestures or a scoped gesture grip with pointer capture or an overlay. Handle cancellation and release, including when a pane closes mid-drag. |

### Automated enforcement

Follow Chopstitch’s stricter policy. Gryth checks seven hook names in `scripts/no-react-state.test.mjs`. Chopstitch shares `scripts/react-hooks.mjs` between ESLint and `scripts/no-react-hooks.test.mjs`, which tests itself before scanning source. Both projects also lint unbuffered editable inputs. Adapt the policy locally without runtime dependencies on either checkout.

- Run a fast standalone source test before Vitest in the normal npm test path and enforce the same restrictions as ESLint errors. Run both in CI. Use a shared rule list and syntax-aware parsing of JS, JSX, TS and TSX, including development-only branches. Fail with file, line, offending API and the GRIP alternative. A lint suppression cannot silence the independent test.
- Reject React hook names in executable code, any hook import or re-export from React or React DOM even under an alias, default and namespace runtime imports, and member or computed access to hooks. Catch new hook imports without waiting for the list to change. Allow type-only references, legitimate named non-hook APIs, comments, string literals and GRIP React bindings. Check expressions inside template strings.
- Self-test the checker with passing and failing fixtures for each rule, including aliases, multiline imports, re-exports, wrappers and a future hook name. No approved V2 exceptions. The reference projects require owner approval for any exception, with a matching file, hook, ID and same-line marker. Neither has active approvals.
- During coexistence scan all V2 entries, tools, tests and shared application modules, including local dependencies reached through aliases, barrels and lazy imports. Freeze existing V1-only violations by site and reject additions. A V1-only file becomes subject to the full rule before V2 can reuse it. Remove baseline entries as sites migrate. Do not exempt a whole directory or scan generated bundles or third-party packages. Enforce across the whole application when V1 retires.

## Existing GRIP taps and data flow

[Current registration](../src/main.tsx) creates global atoms, and [runtime.ts](../src/runtime.ts) owns a separate registry. Keep the useful [tap computations](../src/taps.ts) and [grip definitions](../src/grips.ts) while migrating ownership. The application must share Gryth’s registry so destination parameters resolve in the requesting tab.

| Scope | Reuse and required adaptation |
|---|---|
| Gallery | Reuse `createStatusJsonFetcherTap` and `createGlobalNavigationDataProviderTap`. Share a read-only catalogue. Scope caches by gallery URL and index generation. Explicit refresh must invalidate the current 24-hour cache and derived file caches. |
| Desktop | Reuse `createModuleFilterTap` and `createModuleSpecificNavigationTap`. Keep browse cursor, filter text, errors-only and navigation state separate from the committed model key. Both browsers dispatch the same atomic model selection. |
| Model viewer | Keep `createModelResourceProviderTap` as a shared provider. Any part-aware tool supplies its own local part destination parameter, including SCAD. Resolve against the example for `<main>` or the exact `parts_model_files` key for a named output. |
| Example tools | Resolve example-only resources independently of every viewer’s part grip. |
| Text and paths | Reuse `createCodeTextLoaderTap`, `createSourceCodeLoaderTap`, `createPathsPathResolverTap` and `createPathsDocumentLoaderTap`. Prefer Runner’s explicit `path_json_file`. The current resolver guesses from PNG and the loader keys on HTML alone. Accept JSON without either sibling. Retain legacy filename inference and HTML fallback for old galleries. |
| Instance state | Create fresh part, path, inspection, camera, viewport and load-error atoms per viewer. Replace global `ACTIVE_TAB` and panel-collapse state with Gryth focus and arrangement. Keep full screen at page scope. |

Cancel obsolete requests or reject late results by model generation, tab and resource key. A failed download or parse affects only its viewer. Share immutable bytes, geometry and textures where safe. The current scene loader returns cached Three.js objects. Give each viewer its own object hierarchy, controls and mutable material state before attaching or highlighting. Release shared GPU assets only after the last user is gone. Observe pane size directly, suspend hidden rendering and preserve the camera on resize.

### Paths as a comparison tool

Two Paths tabs can show different paths, profile or factory layers, zoom and construction state. Read the existing `sweeps` array alongside `imageMeta`, `segmentMeta`, `matrix` and `pathMatrices`. Preserve section order even when heights repeat or reverse. Display the open, unfilled profile separately with its marker at the selected layer’s `profilePoint` when supplied.

Use Runner’s ring commands and tolerance. Highlight every surviving fitted piece with the same original segment ID, including quadratic and cubic offsets. Keep joins distinct. Link to the original drawing call and show the profile driver separately. Never invent a source location. Route **Show source** to a Python tab associated with the requesting Paths viewer. A missing sweep leaves ordinary path inspection usable.

## Glial persistence

Use a browser-local Glial store over IndexedDB. Follow Chopstitch’s loader order and per-browser-tab origin handling. Chopstitch uses Glial for appearance and a separate project store. Here the **current model itself** must be a Glial value. Normal startup requires no service or account.

| Authority | Durable state |
|---|---|
| Glial, versioned by application, gallery URL and stable desktop ID | One atomic selection record per desktop, including module, shape, example and a unique selection revision. Store validated browsing preferences. Key optional per-view snapshots by desktop, model and stable tab ID for camera, path, visibility and palette state. |
| Gryth desktop document | Desktop and tab identities, tool IDs, links and owner wires, split ratios, docking, active tabs and per-layout placement. Store local part and log stream as serializable tab parameters. Avoid a second layout writer in Glial. |
| Runtime only | Full screen, hover, pointer capture, in-flight requests, errors, loaded files, scene objects and GPU handles. |

**Restore invariant.** Each committed change of example creates a fresh revision, including a return to an earlier example. An explicit reselect of the active example keeps its revision. Glial’s last durable selection decides which example to load. Bind every model-dependent parameter and snapshot to the owning desktop incarnation and selection revision. Persist a viewer instance key in its tab parameters and mint a fresh one on duplication. Gryth’s numeric tab IDs can be reused after close. Never recover a previous viewer’s state by tab number alone.

Treat unbound or mismatched parameters as defaults before resolving URLs, drawing or enabling downloads. Retain the viewer kind and layout, but use Main, fit the camera and clear selections. A matching part name alone proves nothing. If only the Glial change landed, the new example starts at Main. If only Gryth wrote, the previous durable example starts at Main. On late loads or saves, check the live viewer key, revision and resource again. Discard stale work. Only restore a dependent snapshot when its part and file match too.

**Concurrent pages.** One page per gallery owns writes to the shared desk. Acquire exclusive ownership before starting persistence, for example with a browser lock held for the page lifetime. A second page can inspect the saved selection and work independently. Show “Changes in this window won’t be saved” and offer Reload to try again. Give secondary pages a memory-only Glial binding and a fresh, disposable Gryth entry so neither the layout nor its separately stored responsive profiles can overwrite the primary. Never promote a stale copy in place. If ownership cannot be established, use the isolated mode. Keep desktop switching within the owning page fully persistent.

Keep ownership through final writes. Quiesce writers and cancel pending callbacks before release. A suspended page that lost ownership must reload from durable state before resuming shared writes. Scope the main Gryth entry by gallery as well. Forget desktop records a durable retirement of that desktop incarnation before removing its layout. Ignore retired records on restore even after an interrupted layout save. A reused desktop slot receives a new incarnation. A failed retirement must report that it was not saved. Sibling desktops remain valid.

Open storage before initialising taps. Wait for the index and restored desktop identities before validating model keys. Hydrate before enabling writes so an empty first render cannot erase a saved selection. Restore each viewer against its owner and current file. Discard orphaned tool links. Validate saved parts, components and layers against the refreshed data. Fall back to Main with a notice for a removed part. A missing model returns that desktop to the picker. A failed index fetch offers Retry and keeps the saved key.

Persist model changes promptly, coalesce camera and splitter updates through their respective owners, and flush pending writes when the page is hidden. Support a memory-only session with a clear warning if storage is blocked. Both layout resets retain the current model. Forget desktop clears only that desktop’s state. Never restore browser full screen automatically.

## Responsive layout and full screen

Use Gryth’s responsive `DesktopSetup` and `LayoutVariant` declarations. The following are starting defaults taken from Chopstitch’s `src/desk.ts`, adapted to comparison work. Select using available workspace size, with 40 px hysteresis and minimum pane dimensions of 180 × 140 CSS pixels. Allow docking, resizing, tab merging and splitting. Components floats within its own viewer.

| Available width | Default arrangement |
|---|---|
| Below 700 px | One tab group. Prioritise the focused view. Models, Errors and sibling views stay reachable from the tab list or sidebar. |
| 700–1099 px | Two panes. Start with navigation and a viewer. Opening a comparison can use both panes for viewers with navigation available from the sidebar. |
| 1100 px and up | Navigation at left, primary and comparison areas beside it. Give the primary viewer unused comparison space until a second view opens. |

Remember manual arrangements by variant. On rotation or resize keep tab IDs, focus, input, camera, palette ownership and selection. Clamp floating tools within the usable viewport. Provide keyboard and touch menu actions for drag operations. Let lists scroll normally and keep canvas gestures inside their owner.

Retain the [Full screen and Restore controls](../src/App.tsx). Full screen expands the **desktop comparison**, hiding application chrome and navigation while retaining visible viewers, splitters and access to their tools. Preserve the normal arrangement for exit. Keep Restore visible above floating tools. Use the browser Fullscreen API from a user gesture, follow `fullscreenchange` including Escape, handle rejection and offer an in-page mode where unsupported.

## Review findings and delivery checks

The main risks are shared mutable scenes, global selection taps and accidental reuse of the first wired tab. Check these with a small vertical slice before migrating the remaining tools. Chopstitch consumes workspace packages while this viewer currently pins GRIP React 0.3.0. Verify compatible public packages, tab-specific wiring, floating on a responsive foundation and layout restoration in the viewer’s build. No shared-library changes are authorised by this proposal. Record any missing public capability separately.

| Check | Acceptance criterion |
|---|---|
| Two desktops | Select S31 and Box Cylinder independently. Reload, switch and close a viewer. Each desktop retains its own model. Browsing a third module never changes the other desktop. |
| Same-format split | Open two GLBs of the same S31 file. Isolate headers in one and hide them in the other. Move and minimise each palette, then close one owner. Its sibling still renders, picks and downloads correctly. Repeat with 3MF. |
| Component fidelity | On S31, toggle J3 and J4 as a group, then one header. Inspect SW1 and SW2, resistors and overlapping net groups. Picking an already visible occurrence must not jump the tree. |
| Save and Snapshot | Orbit two copies of the same GLB differently and hide headers in only one. Decode both snapshots and check the correct view, dimensions and absence of UI. Both Save downloads must match the original GLB bytes. Repeat with annotated 3MF. For STL use different cameras, decoded snapshots and identical original downloads without component controls. Cover full screen, missing preview PNG and a part switch during capture. Check PNG Save image and both Paths exports independently. |
| Menu and desktop lifecycle | From Models open the same example twice on separate desktops, then switch via the menu. Minimise all views on one, close all on the other and reload. Both remain reachable. Exercise Errors, blank creation, capacity and allocation failure, Cancel, Forget last and slot reuse. |
| Command boundaries | In normal navigation reopen Models twice and both log streams. From expanded and collapsed application navigation try removing a windowless desktop, cancel, simulate retirement failure and reuse the slot after success. |
| MCP assistance | Launch in debug mode, discover the tab and decline pairing. Then accept and inspect two viewer instances, edit one supported value and verify the sibling is unchanged. Stop sharing from full screen and check access ends. Exercise verified reload, duplicate tab, service restart and offline viewing. Confirm ordinary development and production never request Glade or serve assistance configuration. |
| Development debug | Open native debug with no example. Compare available commands with Gryth’s native launcher. Exercise a registered tool directly and remove an empty test desktop without an application prompt. Return to normal navigation and verify normal restrictions. Load the production build with prior debug state and confirm there is no debug access. |
| Settings reset | Arrange two desktops in two variants. Cancel both the global confirmation and a Forget operation. Reset current layout and reload with the other three arrangements intact. Confirm Reset all layouts, interrupt before clearing, reload and verify fresh layouts and no old view state on either desktop. |
| Branding | Under a subdirectory with a light system preference check dark first paint, logo, favicon and title. Change theme, reload and reselect AnchorSCAD Dark. |
| Menu accessibility and settings | At 390 px use touch and keyboard to open and dismiss, switch, reveal a minimised view, and open a second tab. Verify focus after Escape and Restore. Check preferred format fallback, shared splash setting, unavailable commands and debug access in development only. |
| Independent parts | Duplicate BanisterBracket GLB and choose Left physical and Right physical side by side. Open two SCAD panes on the separate left and right files. Switch one to Default physical, which has SCAD and PNG but no GLB. Verify the displayed SCAD and Save target match. Check per-format availability, distinct downloads, independent restore after reload and unchanged sibling panes, including the other SCAD viewer. |
| Original file identity | Display SCAD A, replace it with B at the same URL without an index refresh and force cache pressure. Save must return A without a request. Simulate lost bytes and verify Save remains unavailable until a successful explicit reload displays the new file. |
| Mixed outputs | Compare Box Cylinder Main STL and physical STL. Verify anchors only in Main. Disable GLB requests and confirm coloured 3MF and STL still work independently. |
| Path comparison | Compare different layers of the bevelled box. Use the separate ledge fixture in Core’s `tests/sweep_svg_test.py` for two offsets at the same height. Marker, highlighted source pieces and view box stay independent. Exercise JSON-only and legacy HTML galleries. |
| Responsive and full screen | Exercise 390, 850 and 1440 px, portrait to landscape, manual splits and browser Escape. Verify both wide panes return, Restore remains reachable, and no view resets or grows a duplicate tool. |
| Duplicate vs move | Start with one GLB tab. Duplicate right, move the copy via the panel menu and verify the two identities. At less than twice the minimum width, reject Duplicate right with no extra tab. Exercise Duplicate as tab. |
| Interrupted persistence | Switch A Physical → B Main with identical part keys. Stop after each store writes first. Confirm title and download use Main on the durable example. Repeat A → B → A. Close and recreate the highest-numbered tab and check for stale state. |
| Duplicate browser page | Open two pages. Forget desktop D in the owner while the other resizes and flushes pending writes. Resume and reload. D stays forgotten and sibling desktops survive. |
| Recovery | Switch examples during a slow load, refresh a changed gallery, remove a part, deny IndexedDB and restore a stale layout. No stale geometry or cross-desktop changes appear. |
| Resource lifecycle | Repeatedly duplicate, move and close a 3D tab. Check renderer and listener counts return to baseline, and test the production static build under a subdirectory. |

### Confirmed scope and proposed defaults

- **Confirmed by the user.** One example per desktop. Comparing two examples of the same shape requires two desktops. Part and component choices remain local to each view.
- **Full screen.** Preserve the comparison by default. No separate pane maximise command is assumed.
- **Component tool placement.** Host the floating palette inside its viewer. Gryth’s responsive `viewsOn` groups every ordinary non-minimised tab, so a separate window would consume a pane. Keep its controls, focus and minimise state in the owner context.

### Reference implementation map

In the existing `chopstitch-wz` checkout, see `chopstitch-ui/src/plugin.ts`, `desk.ts`, `studio.ts`, `studioKeeper.ts`, `main.tsx`, `boot.tsx` and `appearance.ts`. The supporting Gryth contracts are in `gryth-ui/dev-docs/GrythPluginContract.md`, `ResponsiveLayoutsAndTouch.md` and `gryth-ui/packages/desktop/src/ops.ts`. The S31 and sweep examples above use the combined Core 1.0.2 gallery.
