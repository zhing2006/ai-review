# Findings and dismissal

Use the same standard to originate a finding and to evaluate feedback from others. Apply the target repository's additional review policy when available.

## Establish the claim

1. Identify the behavior the change promises, the behavior that must remain compatible, and the part of the delivery being reviewed. Inspect the implementation and affected consumers, including unchanged callers.
2. For a behavioral defect, connect a supported entry point, input or state to the actual result. State the expected result, who is affected and how to check it. A deterministic code trace, test, measurement or artifact comparison can establish the result. Distinguish executed checks from proposed tests.
3. For a contract violation, cite the applicable requirement and show the conflicting behavior or artifact. A mandatory reference, test or asset confirmed missing from its required location is a delivery gap. Material unavailable to the reviewer leaves the affected acceptance item unverified. Ask for it only when the conclusion depends on it.
4. Assign severity from the consequence and affected users. Apply the protections below to established findings. Report a credential's location and type and keep its value private. A credible intermittent failure can be established through its reachable state transition even if one run passed.
5. Combine evidence for the same cause and repair. Keep independently repairable issues separate, including two issues on the same line. Use a real location or section; for a binary asset identify the object, property or visible region. Put the fix or decision alongside its verification.

## Protect established findings

When the evidence establishes any of the following, keep the finding regardless of audience, frequency, repair cost or the delivery's private status. Record the applicable value in `finding.protection`.

| Protection | Evidence |
| --- | --- |
| `security` | A reachable violation of a security or privacy boundary, with the affected asset, access or disclosure identified. |
| `data-integrity` | A supported operation loses or corrupts data, including saved state or artifacts used by another person or system. |
| `irreversible-action` | An irreversible operation can be triggered in error or act on the wrong target. Identify the operation and how the trigger or target is reached. |
| `binding-requirement` | The delivered behavior or artifact conflicts with an explicit acceptance criterion, constraint, approved decision or binding project rule. Cite the requirement and conflicting evidence. |

Accept an established protected finding for repair when authorized. If the feasible remedies require an owner to choose, retain it as a decision with the alternatives and consequences. Protected findings may be consolidated under an accepted finding for the same cause and repair. Correct a false claim of protection by documenting the counterevidence at the factual gate. Missing comparison material remains a decision when it prevents judging a required acceptance item.

## Decide which feedback to keep

Apply D-1, D1, D0 and D2 in that order. The first reason supported by its required evidence decides the disposition. If evidence for a proposed dismissal is missing, proceed to the next gate. After the gates, retain a verified defect or necessary decision. Record the reason code and specific evidence for each dismissal. Keep the grounds available for audit.

| Reason | Evidence to record |
| --- | --- |
| D-1 — Factual premise fails, an existing guard covers the path, or the behavior is intentional | Current implementation and actual caller, guard or approved decision. Check that it covers the reported input. An intentional design still has to satisfy its contract. |
| D1.1 — Preference | The applicable naming, design or acceptance rules and the latitude they leave. |
| D1.2 — Already covered by tooling | The exact check and its coverage and result. Track a failing check once. A green formatter says nothing about runtime behavior. |
| D1.3 — Outside scope | Baseline evidence, the absence of a regression from the change, and why the issue is outside the requested deliverable. A regression in an unchanged consumer is in scope. |
| D1.4 — Deliberate trade-off | The approved decision and clause, or the location of the explicit suppression. Show that it applies to this input and still satisfies binding requirements. |
| D1.5 — Speculative requirement | The supported contract or accepted goal and the extra feature the suggestion assumes. |
| D1.6 — Unreachable boundary | The upstream invariant, relevant callers, or a credible bound on values. |
| D1.7 — Unnecessary hardening | Why actual data sources and callers exclude the failure. Internal tools may still consume old files or user input. |
| D0 — No demonstrated consequence | Walk the proposed scenario and identify the missing causal link. Preserve a question if missing evidence prevents a required acceptance decision. |
| D2 — Cost disproportionate to actual use | Identify the actual users, the supported trigger, its consequence, and why the cost exceeds the benefit for this delivery. Consider documented acceptable outcomes or deliberately unsupported configurations. Apply the highest relevant impact for mixed audiences. Verified protected findings bypass this gate. |

For shipped products, include user safety, compatibility and experience. For shared tooling, include changes that block others, corrupt artifacts or produce misleading gate results. For private tools and drafts, prioritize wrong results, crashes and stated requirements. A rare supported input can still cause severe harm. For agent instructions, cite contradictory directions or show the wrong action they produce. To dismiss a request for extra prescriptions, show the delegated decision the agent can make under the current text and check for conflicting instructions.

Publish only confirmed, consequential findings and decisions required to judge or deliver the agreed outcome. Optional polish and hypothetical extensions may yield zero findings. Revisit a past dismissal when the revision or evidence changes its premise.
