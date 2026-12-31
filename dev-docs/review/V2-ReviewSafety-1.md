# AnchorSCAD Browser V2 — SAFETY-AXIS REVIEW

**Review object:** `anchorscad-viewer/dev-docs/AnchorSCAD-Browser-V2.md`, corrected draft `94d84c58827b4a63a91ea02c2755a8c28e22182a`  
**Baseline:** Viewer `96762add99a537811cc6b959826da4a4273652cc`, Chopstitch UI `27542c6e5c1903c52d597feb6323155f78b0aee6`, Gryth UI `b46d130372dd2fcbd0a30e30b2d3cbcdcb316631`  
**Date:** 2026-12-31 AEDT  
**Axis:** Safety, degradation and restart. Independent, adversarial, read-only replacement reviewer. Parallel review unseen. Filed verbatim by the lane owner.

**Verdict: GO** — Both P2 findings closed. No new findings.

## Prior-finding closure table

| ID | Disposition claimed | Verified on corrected tree | Status |
|---|---|---|---|
| P2-1 | Bind selection revisions | Lines 118–120, 157. Interrupt A Physical → B Main with identical keys. Glial first yields B Main, Gryth first yields A Main. Returning to A creates a fresh revision rejecting old Physical before title, rendering or download. | Closed |
| P2-2 | Exclusive writer | Lines 122–124, 158. Duplicate page resize and pending flush reach isolated stores. Retirement precedes removal, so interrupted saves cannot revive D. Resuming without ownership requires reload. Siblings survive. | Closed |

## Changed-range analysis

`git diff` from `1ac6d8d93b5caaea1fb84de15c00fb12dd270a59` matches `V2-RemPlan-1.md`, including placement rollback, owner-local palettes and reusable IDs. No new architectural root cause.

## 0. Evidence base

`git rev-parse` confirmed unchanged tuple before and after. `git show` covered draft 1–170, same-revision `dev-docs/review/V2-Brief.md` 1–9, Viewer `src/taps.ts` 350–375, Chopstitch `src/tabOrigin.ts` 1–39 and Gryth `packages/desktop/src/layoutStorageTap.ts` 22–81. Read filed `V2-ReviewSafety.md` and remediation plan.

## Problem, requirement provenance, and scope

Brief 5–9 requires Glial recall and independent views. Matching part keys and delayed whole-layout writes justify viewer-local safeguards. Viewer documentation alone is authorized. Dependencies remain reference-only. No infrastructure prerequisite.

## 2. Invariant analysis

Reused numeric IDs cannot restore stale snapshots. Failed ownership isolates writes. Failed index retrieval preserves selection (118–128).

## 3. Risks and next action

Proceed to planning. Browser recovery and package compatibility remain implementation checks (146–160).
