# Browser V2 correction round 1

The initial [Consistency](V2-ReviewConsistency.md) and [Safety](V2-ReviewSafety.md) reviews both returned **NO-GO** at `1ac6d8d93b5caaea1fb84de15c00fb12dd270a59`. Their blocking findings are distinct. All concern viewer-owned behaviour. No shared package edits are needed for these design corrections.

| Finding | Disposition in a single spec revision | Closure walkthrough |
|---|---|---|
| Consistency P2-1 | Accept. Separate duplicate commands from Gryth moves. | Duplicate a sole GLB, then move it and retry below minimum size. Expect two independent identities and no extra tab. |
| Consistency P3-1 | Accept. Remove unsupported maximise guidance. | Walk the responsive menu at 850 px and enter and exit desktop full screen. |
| Safety P2-1 | Accept. Bind dependent state to a unique selection revision. | Interrupt each save order and A→B→A with the same part key. Verify the file and title before download. |
| Safety P2-2 | Accept. Give one page write ownership and isolate secondary pages. | Forget a desktop, flush stale layout and Glial work, reload and check siblings. |

Owner checks also clarify floating palettes and reusable tab IDs. The revision changes the persistence boundary, so two fresh independent reviewers will replay the original cases. This is a document review. Browser execution belongs to implementation.
