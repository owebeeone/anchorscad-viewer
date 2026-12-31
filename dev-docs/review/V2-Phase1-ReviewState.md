# Phase 1 — State review

**NO-GO** · One P1 and one P2. GO if both close without regression.

**Evidence** · 2026-12-31, independent read-only `git show` review. Primary viewer `main` remained at `96762add99a537811cc6b959826da4a4273652cc` with unchanged status. Reviewed snapshot `c54615e5958d14cb1569a0d08501bb0a989f4844`, tree `3bc8403eeab86907dd8a973d3062ab9d330444d3`. Static traces only.

**Scope** · Phase1.md and plan §1 require immediate revocation and reachable sharing controls. Both remedies are viewer-local. Siblings remain reference-only. No Phase 2 persistence required.

**P1-1** · `debug/assistanceController.ts:21–24`, `connection.ts:22–37,55–65`, `assistanceMount.tsx:53–57`. Reload while paired, delay configuration or route fetch, then Stop sharing. Abort precedes connection cleanup registration, leaving the enabled resume record intact. Reload again and the previous authority can resume despite Stop. Clear retained authority synchronously on explicit Stop, including pending attempts. Test both delayed fetches and verify fresh approval is required.

**P2-1** · `shell/Navigation.tsx:167–169,201–213`, `debug/assistanceMount.tsx:24–30`. Welcome and About call `showModal()`, making the external Stop control inert while sharing continues. Render sharing controls inside either modal and verify keyboard and pointer revocation during resumed Welcome and manual About.

**Other checks** · Development gating, loopback defaults, launcher cleanup and serial rejection of late callbacks held by inspection. Runtime shutdown and production exclusion remain unverified independently.
