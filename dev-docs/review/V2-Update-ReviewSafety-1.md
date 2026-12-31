# Browser V2 parity correction — SAFETY-AXIS REVIEW

**Review object:** `dev-docs/AnchorSCAD-Browser-V2.md` and `AnchorSCAD-Browser-V2-Plan.md` at `37c9a3434f4d74d628655ef0f2bb196c33276762`  
**Baseline:** `fe07bcf231cd652126817e69dc757320c519461d`, viewer HEAD `96762add99a537811cc6b959826da4a4273652cc`  
**Date:** 2026-12-31 AEDT  
**Axis:** Independent, adversarial, read-only recovery and resource identity review.

**Verdict: GO** — No open findings.

## Prior-finding closure table

| ID | Disposition claimed | Verified on corrected tree | Status |
|---|---|---|---|
| P2-1 | Pin live originals and prohibit Save refetch | Replaced SCAD A with B at the same URL without refreshing. Cache pressure retains A. Simulated byte loss disables Save until explicit reload displays the replacement. | Closed |

## Changed-range analysis

Specification lines 118, 188–190 and plan lines 33, 55 correct eviction, byte identity and STL verification. No new architectural root causes.

## 0. Evidence base

Read `V2-Update-RemPlan-1.md` and the targeted `git diff`. `git rev-parse` verified unchanged HEAD and both revision trees before and after inspection.

## Problem, requirement provenance, and scope

The update brief requires original-file Save and cache reuse. Retaining live Blobs enforces both within viewer scope. Dependencies remain reference-only. No additional prerequisites.

## 2. Invariant analysis

Refresh cannot replace a live handle. Hidden tabs and pending downloads retain their original bytes. Interrupted restoration and duplicate-page protections remain unchanged.

## 3. Risks and next action

Accept the corrected design. Exercise the prescribed browser regressions during authorized implementation.
