# Browser V2 update — CONSISTENCY-AXIS REVIEW

**Review object:** Proposed `dev-docs/AnchorSCAD-Browser-V2.md` and `AnchorSCAD-Browser-V2-Plan.md` at `fe07bcf231cd652126817e69dc757320c519461d`  
**Baseline:** Accepted specification `94d84c58827b4a63a91ea02c2755a8c28e22182a`, viewer HEAD `96762add99a537811cc6b959826da4a4273652cc`  
**Date:** 2026-12-31 AEDT  
**Axis:** Consistency and first-use surface. Independent, adversarial, read-only. No peer report consulted. Filed verbatim by the lane owner.

**Verdict: GO** — One P3 documentation defect.

## 0. Evidence base

Verified primary `anchorscad-viewer` checkout, `main`, HEAD and both trees unchanged before and after. Read specification 1–207 cold, plan 1–69 and both V2 briefs via `git show`. Compared revisions with `git diff`. Checked committed Splash, App, taps, ThreeDViewer and ViewerControls. Excluded working changes.

## Problem, requirement provenance, and scope

`V2-Update-Brief.md` 3–7 adds feature parity to `V2-Brief.md` 5–9. The current splash timer skips empty repository lists (`Splash.tsx` 23–31). The proposed index-based timer addresses this locally. Source precedence follows `taps.ts` 226–239. Only viewer documents are authorized. Dependencies remain references. No external prerequisite introduced.

## 1. Findings

### [P3-1] STL cannot repeat the component-hiding test

Specification 188 directs testers to repeat the GLB comparison including hidden headers for STL. Lines 34–36 and 104 exclude STL component inspection. Opening two identical STLs provides no header toggle, leaving the mandatory acceptance table ambiguous (plan 69). Restrict hiding to annotated GLB and 3MF. For STL verify different cameras, decoded snapshots and identical original downloads without Components.

## 2. Invariant analysis

Walked through splash dismissal, manual About, selection, duplicate versus move, closing, narrow tab fallback and full-screen Restore. SCAD’s separate part selection, unavailable GLB choice, independent source navigation and original-byte Save agree across specification 51–55, 84–89, 112–120 and plan 23–55. Responsive and placement checks remain intact.

## 3. Risks and next action

Clarify the STL acceptance row before execution. Browser behavior remains untested at design review.
