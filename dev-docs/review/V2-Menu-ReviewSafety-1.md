# V2 Menu — SAFETY-AXIS REVIEW

**Review object:** Draft specification and plan at `1b47fdbd1bdf26e0a1ce5ac59b7b6f7b7d1aba5a`  
**Baseline:** Viewer `96762add99a537811cc6b959826da4a4273652cc`, Chopstitch UI `27542c6e5c1903c52d597feb6323155f78b0aee6`, Gryth UI `b46d130372dd2fcbd0a30e30b2d3cbcdcb316631`  
**Date:** 2026-12-31  
**Axis:** Safety. Independent, adversarial, read-only.

**Verdict: GO** — No open findings.

## Prior-finding closure table

| ID | Disposition claimed | Verified on corrected tree | Status |
|---|---|---|---|
| P2-1 | Explicit global reset | Retraced Settings across two desktops and two variants. Cancellation preserves all four. Local reset preserves three. Confirmed global reset rebuilds both desktops. | Closed |

## Changed-range analysis

`git diff fa3aae5 1b47fdb` confines changes to shell controls, recovery, branding, corresponding checks and amended authority. No new architectural defect.

## 0. Evidence base

Verified unchanged tuples before and after inspection. Read all briefs, prior Safety report, remediation plan, specification lines 39–67, 93, 210–230, 257–259 and plan phases 1, 2 and 6.

## Problem, requirement provenance, and scope

The user accepts global Settings reset and requires existing dark branding. Gryth `Settings.tsx:27`, `taps.desktop.ts:448,509–510` and `layoutStorageTap.ts:324–332` establish the destructive route. Viewer-local interception suffices. Only Viewer documentation is authorized. Dependencies remain reference-only.

## 2. Invariant analysis

Failed generation writes prevent clearing. Interruption after recording excludes stale snapshots. Isolated sessions cannot erase shared layouts. Viewer `index.html:5–32` confirms branding.

## 3. Risks and next action

Runtime recovery remains untested. Retain the phase 2 interruption checks before enabling global reset.
