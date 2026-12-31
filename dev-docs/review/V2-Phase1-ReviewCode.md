# Phase 1 — CODE-AXIS REVIEW

**Review object:** anchorscad-viewer c54615e5958d14cb1569a0d08501bb0a989f4844  
**Baseline:** main 96762add99a537811cc6b959826da4a4273652cc  
**Date:** 2026-12-31  
**Axis:** Code and Surface. Independent, peer-blind, read-only.

**Verdict: NO-GO** — Two P2 findings block.

## 0. Evidence base

Verified both SHAs at start and end. Read `Phase1.md` cold, then `git diff --stat` and `git show` for the plan §1, specification, scripts, Vite and V2 sources. No builds or live tests.

## Problem, requirement provenance, and scope

The operator requires a localhost viewer with unrestricted development debug and opt-in assistance. Viewer-only fixes suffice. Existing sibling builds remain reference-only. Durable PNG tools and recovery are deferred.

## 1. Findings

### [P2-1] Modal disables Stop sharing

`Navigation.tsx:167–175,201–213` calls `showModal()`. `assistanceMount.tsx:23–31` places sharing controls outside About and Welcome. Pair then open About, or resume on reload. Browser modality makes Stop sharing inert, violating spec §Glade step 3. Render sharing controls inside each active modal. Test keyboard revocation without first dismissing either dialog.

### [P2-2] Lazy imports bypass GRIP enforcement

`policy.mjs:105–112` collects literal imports only. `import.meta.glob('../components/*.tsx')` can load baselined `ModuleBrowser.tsx` without `project.mjs:34–44` marking it strict. Spec §Automated enforcement requires shared lazy dependencies checked. Expand local globs or reject unresolved viewer globs. Test both gates against this fixture.

## 2. Invariant analysis

Development gating, tab-local zoom and welcome-only timeout match the plan. Launcher documents startup and shutdown.

## 3. Risks and next action

Correct both findings and verify against the revised tuple.
