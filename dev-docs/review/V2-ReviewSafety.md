# AnchorSCAD Browser V2 — SAFETY-AXIS REVIEW

**Review object:** `anchorscad-viewer/dev-docs/AnchorSCAD-Browser-V2.md`, proposed draft at `1ac6d8d93b5caaea1fb84de15c00fb12dd270a59`  
**Baseline:** Viewer `96762add99a537811cc6b959826da4a4273652cc`, Chopstitch UI `27542c6e5c1903c52d597feb6323155f78b0aee6`, Gryth UI `b46d130372dd2fcbd0a30e30b2d3cbcdcb316631`  
**Date:** 2026-12-31 AEDT  
**Axis:** Safety, degradation and restart. Independent, adversarial, read-only. Parallel review unseen. Filed verbatim by the lane owner.

**Verdict: NO-GO** — Two P2 findings block. I pre-commit to GO on a revision resolving P2-1 and P2-2 as specified.

## 0. Evidence base

`git rev-parse` confirmed the object and all three HEADs before and after inspection. `git show` and `git grep` covered the draft lines 1–157, same-revision `dev-docs/review/V2-Brief.md` lines 1–9, Viewer `src/taps.ts` 350–375, Chopstitch `src/tabOrigin.ts` 1–39 and Gryth `packages/desktop/src/layoutStorageTap.ts` 22–81. Excluded working-tree changes.

## Problem, requirement provenance, and scope

Brief lines 5–9 require Glial model recall, one example per desktop and independent views. Existing part lookup accepts matching keys across examples. Only Viewer design documents may change. Local restoration and writer rules suffice. No dependency edits or infrastructure prerequisites follow.

## 1. Findings

### [P2-1] Restored parameters lack a model binding

Draft 14, 112–118, 146. Select A’s `default_physical`, then switch to B with the same part key. Lose the page after Glial commits B but before Gryth saves Main. Gryth delays writes 300 ms and silently tolerates failure (38, 64–73). B passes part validation and restores Physical, violating the promised reset and changing downloads. Bind model-dependent parameters to the selection revision and reset mismatches. Test both write orders and A→B→A with identical part keys.

### [P2-2] Duplicated pages can overwrite saved desktops

Draft 108–118. Chopstitch origins distinguish Glial operations (1–13). Gryth saves the whole layout by entry (40–43, 67–69). Duplicate a page, forget desktop D in one, then resize in the stale copy. Its later save can resurrect D’s layout. Define application-level writer arbitration, including stale flush rejection or secondary memory-only operation. Repeat with pending writes, reload and verify D stays forgotten and siblings survive.

## 2. Invariant analysis

Owner-specific palettes, isolated scenes and late-result rejection address sibling closure and slow loads (65–71, 98). Missing formats, malformed ontology, failed index and absent sweeps have explicit degradation paths (21, 84, 104, 116). Restore remains reachable through full-screen rejection and Escape (132, 145).

## 3. Risks and next action

Runtime package compatibility remains unverified as anticipated at line 136. Amend persistence semantics and recovery checks for both interleavings before planning.
