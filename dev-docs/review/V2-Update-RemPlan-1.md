# Feature parity corrections

At `fe07bcf231cd652126817e69dc757320c519461d` the [Safety report](V2-Update-ReviewSafety.md) blocks acceptance. [Consistency](V2-Update-ReviewConsistency.md) identified a separate test ambiguity. One documentation correction covers both.

| Finding | Disposition | Verification |
|---|---|---|
| Safety P2-1 | Retain the original Blob per live resource and download. Never refetch on Save. Require explicit reload if bytes are missing. | Replace A with B under the same URL without refreshing the index. Attempt eviction and then simulate byte loss. Only A can be saved until B is loaded and displayed. |
| Consistency P3-1 | Separate the STL camera test from GLB and 3MF visibility checks. | Two STL views can complete the snapshot and byte comparison with no component controls. |

The correction narrows the existing cache eviction policy and clarifies tests. Ownership, storage architecture, application interfaces and dependencies are unchanged.
