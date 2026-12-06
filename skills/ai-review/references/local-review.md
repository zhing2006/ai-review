# Local review and refinement

## Scope and depth

Capture the requested paths, supplied diff or explicitly selected change range and its baseline. If the target is ambiguous ask one focused question. A patch without writable files supports a review and suggested patch. A declared directory bounds writes to its resolved tree. Read outside it as necessary to trace consumers. Preserve other work and protect requirements, decisions and acceptance criteria from automatic edits.

Use the repository's requirements, PR description, issue, explicit user request or agreed plan as the intent anchor. Record which source you used. Run an applicable plan or artifact validator when the project provides one and confirm there is implemented work to review. With no formal plan, use the stated behavior and existing contracts. If a behavior genuinely needs a product decision, name the alternatives and consequences.

Use the user's chosen depth. Otherwise use lite for narrow low-risk work and standard for a multi-component change. Adversarial is an explicit opt-in.

| Depth | Dispatch |
| --- | --- |
| Lite | One reviewer checks intent plus the primary domain lens. Keep separate conclusions for both. |
| Standard | Check intent, correctness and the domain-specific lenses implicated by the change. |
| Adversarial | Add the relevant failure-mode lenses from the perspective guide. Seek counterexamples with actual triggers. |

## Independent review

Use the host's authorized read-only reviewers, independent CLI sessions or worktrees when available. Prefer a different model family from the implementer for an independent review. Do not forward private material to another service without permission. When no independent reviewer is available, perform an explicitly labeled single-agent pass. Missing parallel capacity changes scheduling, not the agreed depth.

Give each reviewer the target, baseline or supplied diff, readable intent sources, one lens, the shared evidence policy, requested focus and response contract below. For a merged session enumerate all assigned lenses. Resume only the matching session for the same review, lens and revision history. Never resume an implicit “last session”. Use read-only workers, bounded waits and owned temporary paths. Keep one writer for fixes and the report.

On a host with managed workers, allocate only available slots, bind each dispatch to its actual worker handle and collect the full response. On a CLI-only host, use the installed reviewer's documented read-only invocation, capture its output, exit status and explicit session ID outside tracked deliverables. If a worker dies, inspect its completed output before retrying. Recreate only the affected assignments. Keep orchestration mode and the private handle-to-lens map in the resume state; invalidate handles on a backend change.

A reviewer returns its lens, verdict and findings. Each finding has severity (blocker, major or minor), disposition (actionable or decision needed), location, evidence and consequence, plus a minimal repair and verification or the specific decision needed. Record coverage privately when a lens requires a checklist. A completed lens can return **approve, zero findings**.

Retry transient transport failures up to three total attempts per lens; honor backoff. Retry malformed or missing lens output once. Preserve completed lenses. Authentication, exhausted budget or unavailable models need intervention. If all reviewers fail, record **failed, awaiting intervention**. For a partial failure, retain valid findings and identify the unexamined scope as a decision. Neither case is approval.

## Aggregate, repair and confirm

1. Check each claim at its location against the current revision. Consolidate the same cause and repair across lenses. Evidence from a reviewer is a lead, not approval to change scope.
2. No accepted findings: **approved**. A material unknown, incompatible requirements or a human choice: **awaiting decision**. A verified defect with a bounded fix: **needs attention**.
3. In review-only mode, deliver the findings. In repair mode, apply independent fixes serially within the authorized paths. For a diff-only target, offer the bounded patch. Follow the repair guide; validate affected behavior and keep unrelated changes intact.
4. Confirm each repaired finding and check consumers the repair touched, including previously supported inputs. Compare final behavior with the original intent and explicit decisions. A reviewer comment, edited description or resolved thread alone cannot authorize a change in product direction.
5. Minor-only repairs may finish after targeted verification. For major or blocking repairs run a confirmation round. Pause at each third lite round before continuing, stop after ten rounds total, at a user stop, or when verification cannot proceed. Preserve unresolved decisions; use **inconclusive** rather than claiming a pass.

## Report, resume and handoff

Use the project's report convention when present. For continuing multi-round work, keep a durable report in a user-approved or project-designated location; a one-pass review may be returned directly in chat. Record target, baseline and reviewed revision (or file fingerprints), depth, execution mode, round number, per-lens verdict, distinct accepted findings, actions and verification, outstanding decisions and terminal status. Record exact error summaries for failed lenses. Keep secrets, transient session identifiers and local scratch paths out of shared reports.

Resume from the last completed round. Reconfirm the target and any outstanding human decisions; rerun affected lenses when the target changed. Record deviations and resulting behavior in the delivery notes when that is part of the workflow. Present proposed changes to protected requirements as a separate diff for approval. At handoff, offer an explanation and optional teach-back unless the user asked only for findings. If selected, give the necessary context and short single- or multiple-choice questions with unambiguous answers. Retest missed decisions or outcomes without reopening the review. Hand off reusable lessons to the project's learning process when applicable. Validate reports and updated notes against existing project conventions. Remove only the temporary sessions, worktrees and files owned by this review; preserve dirty or shared worktrees.
