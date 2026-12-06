# Findings and dismissal

Use the same standard to originate a finding and to evaluate feedback from others. Apply the target repository's additional review policy when available.

## Establish the claim

1. Identify the behavior the change promises, the behavior that must remain compatible, and the part of the delivery being reviewed. Inspect the implementation and affected consumers, including unchanged callers.
2. For a behavioral defect, connect a supported entry point, input or state to the actual result. State the expected result, who is affected and how to check it. A deterministic code trace, test, measurement or artifact comparison can establish the result. Distinguish executed checks from proposed tests.
3. For a contract violation, cite the applicable requirement and show the conflicting behavior or artifact. A mandatory reference, test or asset confirmed missing from its required location is a delivery gap. Material unavailable to the reviewer leaves the affected acceptance item unverified. Ask for it only when the conclusion depends on it.
4. Assign severity from the consequence and affected users. Prioritize reachable security or privacy failures, data loss, unsafe irreversible effects and missed binding requirements. Protect secrets in reports: give location and type. A credible intermittent failure can be established through its reachable state transition even if one run passed.
5. Combine evidence for the same cause and repair. Keep independently repairable issues separate, including two issues on the same line. Use a real location or section; for a binary asset identify the object, property or visible region. Put the fix or decision alongside its verification.

## Decide which feedback to keep

Apply the following in order. Record the applicable reason and the specific evidence when dismissing an external review. Keep evidence for audit; summarize counts by default.

| Reason | Evidence to record |
| --- | --- |
| D-1 — Factual premise fails, an existing guard covers the path, or the behavior is intentional | Current implementation and actual caller, guard or approved decision. Check that it covers the reported input. An intentional design still has to satisfy its contract. |
| D1.1 — Preference | The applicable naming, design or acceptance rules and the latitude they leave. |
| D1.2 — Already covered by tooling | The exact check and its coverage and result. Track a failing check once. A green formatter says nothing about runtime behavior. |
| D1.3 — Outside scope | Baseline evidence, the absence of a regression from the change, and why the issue is outside the requested deliverable. A regression in an unchanged consumer is in scope. |
| D1.4 — Deliberate trade-off | The decision or explicit suppression and its boundaries. |
| D1.5 — Speculative requirement | The supported contract or accepted goal and the extra feature the suggestion assumes. |
| D1.6 — Unreachable boundary | The upstream invariant, relevant callers, or a credible bound on values. |
| D1.7 — Unnecessary hardening | Why actual data sources and callers exclude the failure. Internal tools may still consume old files or user input. |
| D0 — No demonstrated consequence | Walk the proposed scenario and identify the missing causal link. Preserve a question if missing evidence prevents a required acceptance decision. |
| D2 — Cost disproportionate to actual use | Identify who uses the deliverable, the consequence, and the value of the change. Apply the highest relevant impact when a delivery serves several audiences. |

For shipped products, include player/customer safety, compatibility and experience. For shared tooling, include changes that block others, corrupt artifacts or produce misleading gate results. For private tools and drafts, prioritize wrong results, crashes and stated requirements. A low-probability case with a reachable path and severe consequence deserves review. For agent instructions, report contradictory directions or an observable wrong action; a delegated implementation choice alone needs no additional prescription.

Publish only confirmed, consequential findings and decisions required to judge or deliver the agreed outcome. Optional polish and hypothetical extensions may yield zero findings. Revisit a past dismissal when the revision or evidence changes its premise.
