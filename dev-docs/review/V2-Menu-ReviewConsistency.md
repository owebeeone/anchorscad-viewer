# V2 Menu — CONSISTENCY-AXIS REVIEW

**Review object:** Proposed Browser V2 specification and plan, `37c9a34..fa3aae5ad43f1af814553a267efc7f5379f29d76`  
**Baseline:** Viewer `96762add99a537811cc6b959826da4a4273652cc`, Chopstitch UI `27542c6e5c1903c52d597feb6323155f78b0aee6`, Gryth UI `b46d130372dd2fcbd0a30e30b2d3cbcdcb316631`.  
**Date:** 2026-12-31  
**Axis:** Consistency and Surface. Independent, adversarial, read-only and peer-blind.

**Verdict: NO-GO** — Two P2 findings.

## 0. Evidence base

`git show`, `git diff` and `git grep` on committed documents and sources. Tuple unchanged at start and finish. Read specification lines 5–60 cold, then plan, three linked briefs, reference navigation, shell and hook checks.

## Problem, requirement provenance, and scope

The menu brief requires development plugin access, desktop switching and GRIP-only state. The original brief confirms one example per desktop. Viewer documents alone are authorized. A viewer-owned development launcher can preserve these requirements without changing dependencies.

## 1. Findings

### [P2-1] Debug launcher exposes owner-only tools

Specification 41–43, 60, 73 requires the registered launcher yet forbids standalone Components. Gryth `Desktop.tsx` 224–228, 709–720 lists every non-grid tool and passes only `toolId`. Open debug without a GLB and Components appears ownerless. Specify filtered application launch actions or keep Components entirely outside registered launchable tools. Verify no standalone entry and enforce singleton and stream rules.

### [P2-2] Debug desktop removal bypasses Forget

Specification 39, 52, 217 requires confirmed retirement. Close every tab on a selected desktop with another surviving. Gryth `Desktop.tsx` 671–679, 731, 778 exposes **Remove empty desktop**, which drops the slot directly. Require development navigation through application lifecycle commands. Test cancellation, retirement failure and slot reuse through debug access.

## 2. Invariant analysis and Surface

Models → Open in new desktop → switch → restore minimised view → Cancel/Forget works on paper. Automatic and splash defaults are specified. Phase 1 checks shared lazy imports before reuse and freezes V1 violations.

## 3. Risks and next action

Amend the development surface and phase checks, then retrace both bypasses.
