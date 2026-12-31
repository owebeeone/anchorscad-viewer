# V2 Menu — SAFETY-AXIS REVIEW

**Review object:** `AnchorSCAD-Browser-V2.md` and `AnchorSCAD-Browser-V2-Plan.md`, draft amendments at `fa3aae5ad43f1af814553a267efc7f5379f29d76` since `37c9a3434f4d74d628655ef0f2bb196c33276762`  
**Baseline:** Viewer `96762add99a537811cc6b959826da4a4273652cc`, Chopstitch UI `27542c6e5c1903c52d597feb6323155f78b0aee6`, Gryth UI `b46d130372dd2fcbd0a30e30b2d3cbcdcb316631`  
**Date:** 2026-12-31  
**Axis:** Safety. Independent, adversarial, read-only. No reliance on the parallel review. Filed verbatim by the lane owner.

**Verdict: NO-GO** — One P2 blocks. I pre-commit to GO on a revision resolving P2-1 as specified.

---

## 0. Evidence base

Verified unchanged tuples with `git show`. Inspected the document diff, all three briefs, specification lines 35–60, 160–178 and 201–221, plan phases 1–3 and 6, and committed sources via `git grep` and `git show`.

## Problem, requirement provenance, and scope

The menu brief requests standard Settings, independent desktops and enforced GRIP migration. Viewer documentation alone is editable. Existing Gryth behavior below demonstrates why the viewer must specify how it integrates Settings. No dependency change is required by this finding.

## 1. Findings

### [P2-1] Standard Settings exposes a second, destructive reset

Specification lines 39, 56 and 60 require isolated reset but leave the standard Settings button unaddressed. Gryth `packages/plugins/settings/src/Settings.tsx:27,106` invokes `DESKTOP_RESET_LAYOUT`. Desktop `taps.desktop.ts:448,509–510` binds it to persistence reset and all responsive layouts. `layoutStorageTap.ts:324–332` clears the entire entry and reloads.

Arrange two desktops, open Settings and choose Reset layout. The default route loses both saved arrangements. Require the viewer to redirect this control to the scoped command or suppress it. In phases 1 and 6 exercise Settings reset and reload, verifying sibling layouts, other variants, views and selections survive.

## 2. Invariant analysis

Index failure preserves navigation and saved keys. Retirement precedes layout removal. The V1 baseline cannot exempt a reused module such as `SceneViewer.tsx:6,48` from the hook gate.

## 3. Risks and next action

Correct the Settings integration contract and its regression check before approval.
