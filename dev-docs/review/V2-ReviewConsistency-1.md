# AnchorSCAD Browser V2 — CONSISTENCY-AXIS REVIEW

**Review object:** Proposed `dev-docs/AnchorSCAD-Browser-V2.md` and controlling `dev-docs/review/V2-Brief.md` at `94d84c58827b4a63a91ea02c2755a8c28e22182a`  
**Baseline:** anchorscad-viewer `96762add99a537811cc6b959826da4a4273652cc`, chopstitch-ui `27542c6e5c1903c52d597feb6323155f78b0aee6`, gryth-ui `b46d130372dd2fcbd0a30e30b2d3cbcdcb316631`  
**Date:** 2026-12-31 AEDT  
**Axis:** Consistency and Surface. Independent, adversarial, read-only, peer-blind replacement review. Filed verbatim by the lane owner.

**Verdict: GO** — Both prior findings closed. No new findings.

## Prior-finding closure table

| ID | Disposition claimed | Verified on corrected tree | Status |
|---|---|---|---|
| P2-1 | Separate duplication and movement | Lines 17–21, 118, 156 give a sole GLB a new independent copy. Join tabs moves that copy intact. A 359 px target disables Duplicate right and offers Duplicate as tab. Failed placement rolls back. | Closed |
| P3-1 | Remove maximise guidance | At 850 px the panel menu moves or resets. Desktop Full screen preserves both viewers. Restore or Escape returns to the arrangement (137–142, 155, 165). | Closed |

## Changed-range analysis

Diff from `1ac6d8d93b5caaea1fb84de15c00fb12dd270a59` matches `V2-RemPlan-1.md`. Owner-local palettes, desktop isolation, revision binding and exclusive persistence introduce no new architectural defect. Gryth `responsive/runtime.ts:50–54,133` keys profiles by entry, supporting secondary-page isolation.

## 0. Evidence base

Verified tuple unchanged at start and finish. Read actions cold, then full draft, brief, filed prior Consistency report and remediation plan. Used `git show`, `git grep`, `git diff` and `git rev-parse`. Excluded working changes.

## Problem, requirement provenance, and scope

Brief lines 3–9 request independent comparisons within one example per desktop. Viewer `ModelDetailView.tsx:69–87` selects one format. Viewer-local commands address this limitation within documentation scope. Dependencies remain reference-only.

## 2. Invariant analysis and Surface

Models → example → PNG → GLB → Duplicate right → Components → minimise → restore → close leaves the sibling intact. Gryth `responsive/model.ts:34–38,83–118` and `ResponsiveWorkspace.tsx:111–112,176–185` confirm grouping, minima and movement. Viewer `App.tsx:174,199` confirms Full screen and Restore labels.

## 3. Risks and next action

Proceed to phased planning. Verify placement and restoration in the proposed vertical slice. No browser execution occurred.
