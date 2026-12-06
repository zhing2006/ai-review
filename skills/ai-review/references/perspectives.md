# Review perspectives

Always include **intent alignment**. Walk each stated acceptance scenario, required constraint, chosen design, documented deviation and expected artifact. Cite the observed behavior or location. Verify the final delivery still serves the approved goal after repair. A missing required artifact and an unreadable comparison source have different dispositions.

Select the lenses that correspond to the actual delivery and depth. Check an applicable rubric thoroughly without a minimum number of findings.

| Delivery | Standard lenses | Additional adversarial lenses |
| --- | --- | --- |
| Code and shared tools | Trace normal and failure paths from real callers; check structure and names against actual contracts; assess whether tests observe required behavior. | Reachable interleavings, boundaries, hidden failure or rollback paths, persistent and API compatibility, concrete regression-test gaps. |
| Specifications and product design | Trace claims and values to their authoritative source; compare decisions across stages/modules; verify that downstream teams can implement and test the result; examine the intended user experience. | Conflicting contracts, incentives and misuse, interrupted states, undeclared dependencies, user comprehension, evidence for audience and differentiation claims. Use the project's own applicable stage and domain rubrics. |
| UX and visual or media assets | Check required formats, dimensions, naming, rights, references and delivery locations; compare observable properties against approved direction. Trace navigation, critical tasks, constraints, component reuse, export/import and target-platform acceptance. | Inspect supported viewports, accessibility or failure states, visual continuity and source-to-runtime discrepancies when requested. |

For ambiguous prose, show two permissible interpretations that produce different outcomes. For visual direction, point to an approved reference and a visible discrepancy. For performance claims, identify workload, frequency and budget. For a proposed missing test, give a supported input, the incorrect result a regression could produce and why the current checks would stay green.
