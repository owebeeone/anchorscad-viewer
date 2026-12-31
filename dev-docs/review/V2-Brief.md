# Browser V2 review brief

**Object** — [Browser V2 specification](../AnchorSCAD-Browser-V2.md), draft review. The user requests a review loop followed by a phased implementation plan. Review the specification first. The subsequent plan is a separate deliverable.

**Original direction** — Rebuild the web viewer using Gryth like Chopstitch. List plugins and translate the desktop metaphor, explore reuse of existing taps, use Glial to remember the current model, keep full screen and support responsive layouts. Allow simultaneous viewers, including split views of the same format with independent content. GLB and 3MF each need a minimisable floating component tool per viewer. The user confirmed “Yes, one example per desktop.” Extra defaults and engineering choices are proposals.

**Boundary** — Documents under AnchorSCAD Viewer’s dev-docs only. Reference-only repositories are the existing viewer implementation, Chopstitch UI, Gryth UI, GRIP, Glial, Runner and the other AnchorSCAD projects. No code, package changes, deployment, new checkout or branch. Existing uncommitted changes to the viewer’s scene loader, package files, depth and 3MF helpers are outside the review. Check portability from the committed baseline. No assumption that the website already supports the proposed features.

**Gate** — Dual review for durable state and user interface. Consistency includes a first-use walkthrough. Safety includes restoration and failure paths. Follow the review-loop skill and primary workspace rules. No implementation approval is implied. The workspace checkpoint covers earlier unrelated reviews. Use local inspection and design counterexamples, with a maximum of two correction rounds.
