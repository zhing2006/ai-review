# Review perspectives

Use the assigned sections and the target project's applicable requirements. Cite a location, measurement, artifact or observation for each conclusion. A completed check may yield zero findings.

## intent-alignment

Check each item in the following six categories. Return one entry in `checks` for every ID in `packet.requiredChecks`, with its `id`, `status` and `evidence`. Use `met`, `violated`, `unverified` or `not-applicable`. Give the source and observed result for each item. Reserve `not-applicable` for a category with no applicable items and explain why. An explicit `requirement-N` or `constraint-N` must be assessed as met, violated or unverified.

1. **Scenarios.** For every acceptance scenario, trace its input or event through the normal entry point to the promised result. Check distinct cases separately, including old data or supported alternatives named in the scenario.
2. **Constraints.** Check each required behavior, compatibility guarantee, prohibited change and explicit scope exclusion against the delivery. Locate the precise conflict for each violation.
3. **Project rules.** Locate the binding project, domain and platform rules for this target. Cite the relevant clause and the delivered behavior or artifact. A rule may designate its own required test or evidence.
4. **Decisions.** Compare each approved choice and subsequent human decision with the current implementation. On a confirmation round, trace the repaired behavior back to the original goal and identify unauthorized changes to it.
5. **Deviations.** Revisit each recorded exception, open deviation or deferred repair. Give its current disposition and evidence. A note about an implementation change does not authorize changing a requirement.
6. **Deliverables.** Compare each promised output, delivery location and required proof with what was supplied. A required artifact verified absent from its agreed location is a delivery defect. When a comparison depends on unavailable evidence, identify the item that remains unverified.

Report a confirmed conflict as actionable when the approved contract determines the fix. Record a decision finding for every acceptance item that depends on missing evidence or a choice between incompatible requirements. Name the evidence or decision that would resolve it. Changing an acceptance criterion, constraint or approved choice requires the user's decision.

## correctness

Read the changed implementation and supplied diff. Starting from real callers and supported data, trace successful, failed and retried operations. Check what is committed, returned or shown at each exit. Follow shared state and resources through initialization, cleanup and partial failure. For hot-path regressions identify the changed allocation, copy, lookup or I/O, the workload and frequency, and the measured effect or violated budget.

## structure

Check names, responsibilities, control flow and abstractions against the relevant project convention and callers. For duplicated rules or competing state owners, show an input that makes them disagree and identify the affected consumer. For an extra layer or branch, show the dependency or behavior it obscures. A naming preference alone can yield zero findings.

## test-alignment

Map each required behavior to an assertion on its observable result. Trace one representative regression through the existing test. Check whether an existence or length assertion accepts the wrong value, a mock supplies the very behavior under test, or a call-count assertion passes despite a wrong result. Check nondeterministic inputs, ordering, time, network and numeric tolerances where they affect the outcome. Identify the assertion that should fail and the result it currently accepts.

## concurrency

Identify shared state, its owners and synchronization boundaries. Trace a feasible ordering of reads, updates, cancellation, publication and callbacks on the actual execution model. Check stale results, compound updates, lock order and callbacks under a lock. Give the events in order and the lost update, stale result or blocked caller they produce.

## boundaries

Use the documented input range and actual producers to select reachable cases at the limit, just outside it, empty or singleton. Trace conversion, signedness, indexing, capacity, depth or size arithmetic as applicable. Identify the exact input and incorrect observable result. Credit guards that cover that input at the supported entry point.

## rollback

Trace each reachable failure from detection through cleanup, reporting and a possible retry. Check for partial writes, lost errors, misleading success or default values, and inconsistent or stale state seen by another consumer. Verify permission failures preserve the required access boundary. Show the operation that fails, the state left behind and what the next caller sees.

## compatibility

Trace supported older data, clients or assets through the new reader, API or runtime. Check missing fields, valid zero or empty values, defaults, public signatures, wire values and migrations against their actual consumers. Where mixed versions are supported, check both directions. Specify the producer and version, sample input and result seen by the consumer.

## test-gaps

Choose a supported boundary, interrupted operation, retry or mixed-version path that matters to acceptance. Describe a plausible behavioral regression, which existing assertions would still pass and the smallest assertion or fixture that distinguishes the wrong result. Identify runtime-specific effects an available test harness cannot observe. Keep proposed checks distinct from executions.

## source-consistency

For each shared concept, reference, decision, name or value that affects implementation, locate its authoritative source and downstream usage. Check units, semantics and the permitted range of local extensions. Flag conflicting definitions with both locations and their downstream consequence. If the decisive reference is unavailable, name the specific claim that awaits verification.

## implementability

Walk an actual downstream task from its inputs through the rules to a testable result. Inspect missing owners, unresolved values, transition conditions and promised follow-ups. For ambiguity, give two interpretations the text allows on the same input and the different outcomes they produce. Identify the production or acceptance step blocked by a missing decision.

## user-experience

Follow an intended user's path from first encounter through the promised outcome. Check the information, choices, feedback, effort and recovery available at the step where the experience changes. Cite the rule or screen and affected task. Where two valid experience choices carry a meaningful trade-off, describe both and request a decision. Distinguish a documented prediction from an observed user reaction.

## conflicting-contracts

Compare what each producer promises with what its consumer requires. Check upstream and downstream references in both directions, shared definitions and ownership, units and lifecycle. Inspect cross-section or cross-module decisions for incompatible values on the same example. Give both locations, the concrete mismatch and the affected handoff.

## edge-states

Walk supported combinations of empty, full, duplicate, simultaneous, interrupted and resumed states. Include the transition that reaches the state and the next permitted event. Identify omitted or conflicting rules that produce an incorrect or indeterminate outcome.

## dependencies

Trace a promised deliverable to the actual systems, content, data, owners and integration work needed to produce and verify it. Check that cross-team inputs exist and upstream decisions permit the promised use. For an undeclared dependency, specify the affected delivery step and what cannot proceed.

## comprehension

Walk the first-use path with only the information the intended user has at that moment. Check how they learn the goal, available actions, consequences and recovery route. Locate the missing or misleading cue and the specific decision it changes. Identify experiential claims that need observation.

## incentives-and-misuse

Trace a sequence of permitted user actions against the promised rules and incentives. Check repeat awards, reset or cancellation behavior, interacting rules and whether an intended limit still applies on each path. Report the consequence at a stated rule or acceptance item. A clean analysis can record the bound that prevents the suspected outcome.

## stage-consistency

Locate the source concept or approved preceding stage for the current output. Trace downstream audience, platform, value proposition, core experience and major scope commitments back to it. Check whether later elaboration changes an approved choice or introduces an undeclared dependency. If this is the first stage, cite its own brief and record that no preceding stage applies.

## audience-fit

Trace each stated audience and use context to the proposed experience, access requirements and value they receive. Identify where and when the promised benefit first becomes available. Check release, business and platform assumptions when the brief makes them relevant. Separate supported audience evidence from hypotheses that require observation.

## differentiation

For a stated differentiator, compare the same task or observable experience with the cited alternative. Name the specific behavior that supports or contradicts the claim and its significance to the intended user. Ask for the missing comparison evidence when acceptance depends on it.

## experience-progression

Trace the promised journey from onboarding to the core experience and later stages. Check when information, meaningful choices, challenges, resources and recovery become available. Examine repetition, pacing and alignment between theme and actual actions at specific steps. Apply any stage thresholds the target project specifies.

## playtest-evidence

Trace claims about comprehension, engagement, retention, accessibility or balance to the observed task, audience and test conditions. Apply the project's experience-review questions where supplied. Record what the design establishes directly and which acceptance claims require actual observation. Never attribute a reaction to participants without corresponding evidence.

## feature-rubric

Identify the feature's applicable sections and the project's required fields or quality checks. For each section, check the fields and their downstream meaning against the approved overview and authoritative definitions. Check the section's applicable rubric item by item, recording the basis for a pass or inapplicability. Missing mandatory content, contradictory rules and unsupported departures need distinct evidence. A fully checked section may have zero findings.

## asset-spec

Check each applicable spec against the delivered object and source. Inspect dimensions, duration, format, channels or transparency, color space, naming, rights, prohibited elements and delivery location where required. Identify the file, object and measured property. Verify promised editable source and trace its normal export, imported references and actual target use whenever those form part of delivery. Cite the artifact or target observation for each required stage.

## visual-consistency

Compare the same asset state or task with the approved reference and applicable style rule. Identify the observable difference in palette, silhouette, hierarchy, motion or finish and its effect. Locate the region, frame or component. A substantive conflict between approved directions needs a decision. An unavailable reference leaves only the affected comparison unverified.

## export-and-runtime

Follow the authoritative source through its normal export, import and target-runtime use. Verify the generated artifact, referenced resources, relevant version or platform and the behavior at the consumption point. Check the evidence is from the artifact and revision under review. Source previews and schema checks cover their own stages. Identify the remaining check when target-platform evidence is needed.

## accessibility

Check the applicable target project's accessibility criteria on the supported task, input method, viewport or media state. Trace perception, navigation, action and feedback. Inspect focus or reading order, labels, contrast, alternatives and recovery where the user's task depends on them. Give the criterion and the step at which the intended user is blocked.

## ux-contract

Identify the approved editable source, components, supported document version and expected generated outputs. Trace a representative change through the normal editor, save, close, reopen and edit again. Check retained values, editable component references and allowed overrides. For generated output trace export, import and actual target use. Account separately for authoring and runtime evidence required by the contract.

## task-flow

Walk each critical user task through its normal navigation, interaction, feedback and recovery states. Check reachability, permitted step limits, non-goals and delivery across supported input modes and viewports. Compare the observed transitions with the approved UX flow. Name the blocked action, missing state or discrepancy and the affected user.
