# Browser V2 specification and phased plan — current decision

**Subsequent user clarification.** The [shell command boundaries](../AnchorSCAD-Browser-V2.md#shell-command-boundaries) now exempt the native development debug sidebar from application restrictions. This supersedes the debug-specific parts of Consistency P2-1 and P2-2. Normal controls and production exclusion remain in scope. The historical verdict below predates this amendment.

**Accepted at `1b47fdbd1bdf26e0a1ce5ac59b7b6f7b7d1aba5a`** after [Consistency and Surface](V2-Menu-ReviewConsistency-1.md) and [Safety](V2-Menu-ReviewSafety-1.md) reported GO. This accepts the [specification](../AnchorSCAD-Browser-V2.md) and [plan](../AnchorSCAD-Browser-V2-Plan.md) only. No remaining findings. Runtime checks remain planned.

The [brief](V2-Menu-Brief.md) includes branding and the clarified global reset. At `fa3aae5ad43f1af814553a267efc7f5379f29d76` both axes found different shell commands bypassing viewer behaviour. [Consistency](V2-Menu-ReviewConsistency.md) identified tool ownership and desktop removal. [Safety](V2-Menu-ReviewSafety.md) identified reset scope. [One correction round](V2-Menu-RemPlan-1.md) addressed all three and fresh reviewers replayed the cases.

## Previous parity decision

**Accepted at `37c9a3434f4d74d628655ef0f2bb196c33276762`** after [Consistency](V2-Update-ReviewConsistency-1.md) and [Safety](V2-Update-ReviewSafety-1.md) both reported GO. This covers the [updated specification](../AnchorSCAD-Browser-V2.md) and [phased plan](../AnchorSCAD-Browser-V2-Plan.md) only. No outstanding findings. No application code or browser tests were run for this design review.

The [update brief](V2-Update-Brief.md) covers the welcome and About panel, Python source retrieval, per-viewer parts including SCAD, snapshots and original downloads. At `fe07bcf231cd652126817e69dc757320c519461d`, [Safety](V2-Update-ReviewSafety.md) found one blocking download identity defect and [Consistency](V2-Update-ReviewConsistency.md) identified a separate STL test ambiguity. The [single correction round](V2-Update-RemPlan-1.md) closed both. Both re-reviews agreed that an active view must retain the displayed bytes. Same-URL replacement was a design walkthrough, with runtime testing planned in phases 3 and 5.

## Previous specification-only decision


**Accepted for planning at `94d84c58827b4a63a91ea02c2755a8c28e22182a`** after [Consistency and Surface](V2-ReviewConsistency-1.md) and [Safety](V2-ReviewSafety-1.md) both reported GO. The [specification](../AnchorSCAD-Browser-V2.md) and [brief](V2-Brief.md) are the reviewed documents. The [implementation plan](../AnchorSCAD-Browser-V2-Plan.md) follows this review and is proposed separately.

| Review | Consistency and surface | Safety and restoration | Open blockers |
|---|---|---|---|
| Initial draft `1ac6d8d93b5caaea1fb84de15c00fb12dd270a59` | [NO-GO](V2-ReviewConsistency.md) | [NO-GO](V2-ReviewSafety.md) | 3 |
| [One correction round](V2-RemPlan-1.md) | [GO](V2-ReviewConsistency-1.md) | [GO](V2-ReviewSafety-1.md) | 0 |

The initial reviews found distinct failures. The first found a conflict with Gryth’s existing Split command and an unsupported maximise instruction. The second identified two ways to restore stale state. Fresh reviewers replayed all four cases after the writer policy changed. No finding remained open. The confirmed unit of selection is one example per desktop.

The hashes identify local documentation snapshots made with a temporary Git index. No branch, checkout or staging-area changes were needed. The reviewed viewer baseline and both reference revisions are recorded in the reports. No application code was tested or approved here. Dependency availability, two simultaneous rendered views and actual browser recovery remain implementation checks. Only the viewer documents are in scope.

## Post-review clarification

The [Save and Snapshot section](../AnchorSCAD-Browser-V2.md#save-and-snapshot) and corresponding acceptance check were added after the reviewed revision to preserve V1 behaviour. The earlier verdict covers the recorded snapshot only.

The [viewer-local part selection rule](../AnchorSCAD-Browser-V2.md#part-selection-inside-each-model-viewer) now follows the availability of distinct part files, including generated SCAD. All sibling tools remain unchanged when one viewer switches parts.

The subsequent [Glade and MCP assistance requirement](../AnchorSCAD-Browser-V2.md#glade-and-mcp-assistance) follows the user’s request for Chopstitch’s opt-in development connection. It postdates the recorded review.

The user subsequently required [complete debug support in Phase 1](../AnchorSCAD-Browser-V2-Plan.md#phase-1-debug-acceptance). Later checks repeat the workflow with production viewer tools.
