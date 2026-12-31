# Browser V2 parity update — SAFETY-AXIS REVIEW

**Review object:** Proposed `dev-docs/AnchorSCAD-Browser-V2.md` and `AnchorSCAD-Browser-V2-Plan.md` at `fe07bcf231cd652126817e69dc757320c519461d`  
**Baseline:** `anchorscad-viewer` HEAD `96762add99a537811cc6b959826da4a4273652cc`, accepted specification `94d84c58827b4a63a91ea02c2755a8c28e22182a`  
**Date:** 2026-12-31 AEDT  
**Axis:** Recovery, resource identity and degraded operation. Independent, adversarial, read-only. No peer evidence used. Filed verbatim by the lane owner.

**Verdict: NO-GO** — One P2. I pre-commit to GO on resolving P2-1 as specified.

---

## 0. Evidence base

`git rev-parse` verified unchanged HEAD and both trees before and after inspection. `git show` covered both review briefs, specification lines 1–207, plan 1–69 and committed `src/taps.ts` 446–493. `git diff` isolated specification changes. Working changes excluded.

## Problem, requirement provenance, and scope

`V2-Update-Brief.md` requires original-file Save, cache reuse and independent part outputs including SCAD. `V2-Brief.md` retains one example per desktop. Viewer documentation alone is authorized. The remedy is viewer-local and requires no Runner, gallery or framework changes.

## 1. Findings

### [P2-1] URL fallback can silently download different bytes

Specification 40, 112–120, 188 and plan 33, 47 require Save to match the displayed original. Load SCAD A, evict its Blob while retaining decoded text, then replace the server file with B at the same URL before refreshing the gallery. On an HTTP cache miss, line 118 permits downloading B. All viewer, revision and URL checks still pass.

Retain original bytes for active consumers or verify fallback bytes against the loaded response before download. On mismatch or unverifiable identity, explain and offer reload. Test eviction and same-URL replacement **without** index refresh. Save must yield A or refuse with recovery.

## 2. Invariant analysis

Specification 84–89 isolates part availability and changes. Lines 153–161 reject mismatched revisions in either interrupted write order, including A → B → A, and isolate duplicate-page flushes from retired desktops.

## 3. Risks and next action

Amend the fallback contract and phase-three regression check. Browser behavior remains untested at design review.
