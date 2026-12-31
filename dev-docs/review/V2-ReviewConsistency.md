# AnchorSCAD Browser V2 — CONSISTENCY-AXIS REVIEW

**Review object:** Proposed `dev-docs/AnchorSCAD-Browser-V2.md` and controlling `dev-docs/review/V2-Brief.md` at `1ac6d8d93b5caaea1fb84de15c00fb12dd270a59`  
**Baseline:** anchorscad-viewer `96762add99a537811cc6b959826da4a4273652cc`, chopstitch-ui `27542c6e5c1903c52d597feb6323155f78b0aee6`, gryth-ui `b46d130372dd2fcbd0a30e30b2d3cbcdcb316631`  
**Date:** 2026-12-31 AEDT  
**Axis:** Consistency and Surface. Independent, adversarial, read-only, peer-blind. Filed verbatim by the lane owner.

**Verdict: NO-GO** — One P2 blocks. One P3 remains. I pre-commit to GO on resolution of P2-1 as specified.

## 0. Evidence base

Verified all revisions at start and end with `git rev-parse`. Read the action table cold, then the brief, full specification and committed sources using `git show` and `git grep`. Excluded working-tree edits. No implementation tests.

## Problem, requirement provenance, and scope

Brief lines 3–9 authorize viewer documentation only. Existing `ModelDetailView.tsx:69–87` chooses one visible format. Independent same-format comparisons require distinct viewer instances. The user confirmed one example per desktop. No dependency changes are required to clarify the proposed commands.

## 1. Findings

### [P2-1] Split means both duplicate and move

Specification lines 17, 66, 122–130 promise new independent viewers under **Split right / Split below**. Gryth `responsive/model.ts:83–118` gives those exact labels to moves retaining the original ID. `ResponsiveWorkspace.tsx:176–184` disables splitting a sole tab into its own group. Open a lone GLB and follow the specified panel command. It is disabled, or targeting another group moves the only GLB. The viewer must distinguish **Duplicate right/below** from Gryth’s existing placement commands and specify behavior when space is insufficient. Retrace a sole GLB, verify duplication produces two independent IDs, moving retains both, and an infeasible duplicate leaves no stray tab.

### [P3-1] Unsupported single-pane maximise guidance

Lines 132 and 152 direct users to Gryth maximise. `Desktop.tsx:790–813` bypasses normal windows in responsive mode. `ResponsiveWorkspace.tsx:176–185` offers placement and reset only. A user following this advice cannot find maximise. Remove that optional promise or specify a viewer-local action and return path. Check the responsive menu walkthrough at 850 px.

## 2. Invariant analysis and Surface

First use proceeds through Models, PNG, GLB, duplication, Components, minimise, restore, close and desktop switching. Duplication fails as documented above. No CLI installation applies. Desktop ownership and palette lifecycle remain coherent. Chopstitch `desk.ts:67–98` supports the proposed thresholds. Viewer `taps.ts:283–296,504–544` supports the stated destination and path adaptations.

## 3. Risks and next action

Revise the command contract and repeat the walkthrough. Retain the owner-local palette fallback at line 153 because Gryth `responsive/model.ts:34–38` groups non-minimised floating views too.
