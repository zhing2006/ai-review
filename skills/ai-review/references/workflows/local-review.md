# Local review and refinement

## Scope and depth

Capture the requested paths, supplied diff or explicitly selected change range and its baseline. If the target is ambiguous ask one focused question. A patch without writable files supports a review and suggested patch. A declared directory bounds writes to its resolved tree. Read outside it as necessary to trace consumers. Preserve other work and protect requirements, decisions and acceptance criteria from automatic edits.

Use the repository's requirements, PR description, issue, explicit user request or agreed plan as the intent anchor. Record which source you used. Run an applicable plan or artifact validator when the project provides one and confirm there is implemented work to review. With no formal plan, use the stated behavior and existing contracts. If a behavior genuinely needs a product decision, name the alternatives and consequences.

Use the depth the user requested or already approved in the delivery plan. If neither specifies a depth, use `lite` even for multi-component changes. Keep the agreed depth for confirmation rounds. Identify the applicable design variant (general, concept or detailed feature) or asset variant (general or UX). Use the project's own stage or domain rubric when supplied.

Record binding acceptance items in the plan's `requirements` and `constraints` arrays. If the project maintains a lessons repository or learning workflow, read the lessons relevant to this change. Include relevant lesson files with read-only specifications, rubrics and affected consumers in `evidencePaths`. Keep authorized repair targets in `paths`. For a change review, the lead obtains the selected diff and baseline and includes comparison evidence in the packet. A reviewer with only the current files can assess current behavior, but needs baseline evidence to attribute a regression or dismiss a claim as pre-existing.

| Depth | Dispatch |
| --- | --- |
| Lite | One reviewer checks intent plus the primary domain lens. Keep separate conclusions for both. A review-only agent that did not develop the target is this reviewer. |
| Standard | Check intent, correctness and the domain-specific lenses implicated by the change. |
| Adversarial | Add the relevant failure-mode lenses from the perspective guide. Seek counterexamples with actual triggers. |

## Independent review

For a lite round, first check whether [direct review](../orchestration/orchestrator.md#direct-review) applies. If it does, the current agent reviews the target itself and the worker instructions below do not apply.

Otherwise select the [orchestration backend](../orchestration/orchestrator.md) and assign read-only reviewers. When selecting a model, follow the [shared reviewer selection order](../orchestration/executor.md). Cindy creates reviewers for this review and reuses its own bindings for retries and confirmations. Obtain permission before forwarding private material, or before switching to a single-agent pass when direct review does not apply. Queue assignments when capacity is limited.

Give each reviewer the target, baseline or supplied diff, readable intent sources, one lens, the shared evidence policy, requested focus and response contract below. For a merged session enumerate all assigned lenses. Resume only the matching session for the same review, lens and revision history. Never resume an implicit “last session”. Use read-only workers, bounded waits and owned temporary paths. Keep one writer for fixes and the report.

On a host with managed workers, allocate only available slots, bind each dispatch to its actual worker handle and collect the full response. On a CLI-only host, use the installed reviewer's documented read-only invocation, capture its output, exit status and explicit session ID outside tracked deliverables. If a worker dies, inspect its completed output before retrying. Recreate only the affected assignments. Keep orchestration mode and the private handle-to-lens map in the resume state; invalidate handles on a backend change.

A reviewer returns its lens, coverage and findings. Each finding has severity (blocker, major or minor), disposition (actionable or decision needed), location, cause, evidence and consequence, plus a bounded repair and verification or the specific decision needed. Intent review also returns an evidenced result for each requested check. Keep checklist results in the review record. A fully examined lens can return zero findings.

Retry transient transport failures up to three total attempts per lens; honor backoff. Retry malformed or missing lens output once. Preserve completed lenses. Authentication, exhausted budget or unavailable models need intervention. If all reviewers fail, record **failed, awaiting intervention**. For a partial failure, retain valid findings and identify the unexamined scope as a decision. Neither case is approval.

## Aggregate, repair and confirm

1. Check each claim at its location against the current revision. Consolidate the same cause and repair across lenses. Evidence from a reviewer is a lead, not approval to change scope.
2. No accepted findings: **approved**. A material unknown, incompatible requirements or a human choice: **awaiting decision**. A verified defect with a bounded fix: **needs attention**.
3. In review-only mode, deliver the findings. In repair mode, apply independent fixes serially within the authorized paths. For a diff-only target, supply the bounded patch and record that application and verification await a writable target or the user's result. Follow the repair guide and validate affected behavior.
4. Confirm each repaired finding and check consumers the repair touched, including previously supported inputs. Compare final behavior with the original intent and explicit decisions. A reviewer comment, edited description or resolved thread alone cannot authorize a change in product direction.
5. Minor-only repairs may finish after targeted verification. For major or blocking repairs run a confirmation round. Pause at each third lite round before continuing, stop after ten rounds total, at a user stop, or when verification cannot proceed. Preserve unresolved decisions; use **inconclusive** rather than claiming a pass.

## Report, resume and handoff

Use the project's report convention when present. For continuing multi-round work, keep a durable report in a user-approved or project-designated location; a one-pass review may be returned directly in chat. Record target, baseline and reviewed revision (or file fingerprints), depth, execution mode, round number, per-lens verdict, distinct accepted findings, actions and verification, outstanding decisions and terminal status. Record exact error summaries for failed lenses. Keep secrets, transient session identifiers and local scratch paths out of shared reports.

Before requesting a decision, write the evidence, practical options, affected users or acceptance items, and the cost of deferring in the report. Identify which repairs can proceed independently. Present changes to protected requirements as a separate diff for approval. On resume, recover the latest completed round and its decision. A deferred item stays visible at handoff.

When the project keeps delivery notes, update actual outputs, deviations, their causes and disposition. Validate the final report and updated notes against repository conventions. If the project maintains a lessons repository or learning workflow, hand off reusable lessons from the review with their evidence and refresh its existing index when required. At handoff give the report location, terminal status, rounds, distinct fixes and verification, dismissals by count, and decisions still needed.

Offer an explanation and optional teach-back for a refinement handoff. The explanation covers the original intent, key decisions, demonstrated result and deviations. Give context before any single- or multiple-choice questions, with at least three plausible options and a unique correct answer set. Give a hint and retest missed items until all are understood. Keep the exercise in conversation. Remove only temporary sessions, worktrees and files owned by a completed review. Keep private resume state while waiting on a decision.
