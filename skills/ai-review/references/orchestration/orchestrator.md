# Review orchestrator (lead)

The lead selects the transport, freezes the scope, assigns lenses, validates receipts and adjudicates evidence. Reviewers have no authority to repair the deliverable. Use Node.js 20+ for the round ledger and executor. The host supplies the worker APIs.

## Select the backend before dispatch

First decide whether the current agent can review directly. Select `self`, skip the probes and start no other agent when all of these hold:

- The depth is `lite`.
- This agent's role is review only. Another agent or person owns the repairs.
- This agent did not write or repair the target, including earlier in a resumed session.
- The user did not ask for a separate or additional reviewer.

Follow [direct review](#direct-review). If authorship is unclear, use a separate reviewer.

Otherwise probe in order and stop on the first success. Record the selection. A command merely being installed is not a successful probe.

1. Discover Cindy's `cindy_orca` MCP tool `get_workspace_info` and call it. A valid workspace selects [Cindy collaboration](executor-cindy.md).
2. Otherwise run `orca terminal list --json`. A valid Orca workspace selects [Orca multi-window](executor-orca.md). Use the current coordinator handle, or identify the intended one before dispatch.
3. Otherwise use [native SubAgents](executor-subagent.md). A lite round that reaches this step also needs a spawned independent reviewer. If the host cannot spawn one, explain the missing capability and offer an authorized external reviewer or an explicitly labeled non-independent pass.

A refusal, permission error or lost worker after selection is a blocker or a retry on that backend. Do not silently open more permissive workers elsewhere.

## Prepare a round

From the installed skill directory, run `node scripts/review-orchestrator.mjs --help`. Choose a **new** private round directory outside the review targets; its parent must exist. Use an ignored or temporary location. Paths in the plan are relative to its workspace. A relative workspace is resolved against the coordinator's current directory.

```json
{"workspace":"/path/to/project","domain":"code","mode":"repair","paths":["src/import.js"],"evidencePaths":["docs/import.md","src/batch.js"],"intent":"A failed import preserves the last accepted configuration.","requirements":["Retry after a parse failure uses the last accepted configuration."],"constraints":["Existing exports must still load."],"focus":"retry behavior"}
```

Write a UTF-8 plan and prepare it:

```sh
node scripts/review-orchestrator.mjs prepare --backend subagent --plan plan.json --state /private/round-1
node scripts/review-orchestrator.mjs status --state /private/round-1
```

Substitute the selected backend. Code uses the `generic` variant. Design supports `generic`, `concept` and `feature`. Assets supports `generic` and `ux`. Omit `variant` for generic. The [perspectives](../rules/perspectives.md) specify the method for each assignment.

Put the review targets in `paths`, an inline `diff`, or both. The default `mode` is `review`. Select `repair` only when the user authorizes fixes. In repair mode writes are bounded by the original authorized targets. Put read-only acceptance sources and affected callers in `evidencePaths`, including read-only exceptions within a target directory. Put individual acceptance items in `requirements` and mandatory restrictions in `constraints`. Both path lists participate in the revision fingerprint. Directory traversal records files and link entries. List a linked referent explicitly to bind its contents.

Omit `depth` to use `lite` for a new review or inherit the previous round's depth with `--previous`. Lite combines intent and the primary lens in one job for one reviewer. Set `depth` to `standard` or `adversarial` only when the user or an approved plan specifies it. These depths dispatch distinct jobs. Run as many independent jobs as the host/user permits and queue the rest. One worker with limited capacity may take successive jobs, keeping their envelopes separate.

## Dispatch and receive

All commands below take `--state DIR`. Only the lead writes the state directory. Serialize short ledger commands even when reviews run concurrently.

1. `claim --job j01` returns the task file and a new attempt ticket. Use [the executor](executor.md) to generate the prompt or run a read-only reviewer. Create, bind and dispatch the worker following the selected backend guide.
2. Persist private transport identifiers with `bind --job j01 --ticket T --binding binding.json`. It accepts a JSON object (for example `{"workerId":"...","session":"..."}`). Record allocation and dispatch receipts as soon as they exist. Never store credentials.
3. Save the full returned JSON to a private file. `record --job j01 --ticket T --result response.json` checks the run, job, ticket, fingerprint and lens results. An intent packet includes six coverage categories and one ID per declared requirement and constraint. Supply evidence for each required check. The ledger retains each valid lens from a partial response. Retry a `pending` job using its next ticket and newly generated task, which lists only the remaining lenses. A `done` job has returned all its assigned lenses. A `failed` job keeps any valid lenses it returned before exhaustion.
4. For an execution/transport failure use `fail --job j01 --ticket T --category transient|malformed|terminal --reason TEXT`. Use backoff for transient failures and respect any retry hint. Each job has at most three attempts and at most two malformed responses. Credentials, permission, unavailable model or hard quota failures require intervention. Do not repeat them as transient failures.

### Direct review

The current agent is first the reviewer, then the lead.

1. Prepare with `--backend self`. The script accepts it only for `lite` depth in `review` mode. Claim `j01`, generate the prompt with [the executor](executor.md) and follow the packet yourself. There is no worker to create or bind.
2. Keep the targets read-only. Cover both lenses, save the full response JSON to a private file and `record` it.
3. Recheck each candidate at its location, then adjudicate, finalize and report as usual. Give the execution mode as direct review and name the model.

Review later revisions from the developer the same way. Once this agent repairs the target, use a separate reviewer for subsequent rounds.

## Adjudicate and resume

Read `status`, inspect each candidate at its current location and decide every candidate exactly once. For an accepted finding, give grounds and optionally correct its kind to `decision` or `actionable`. Dismiss disproved claims with the current counterevidence. Dismissing a protected security, data-integrity, irreversible-action or binding-requirement finding requires `"basis":"disproved"`. Merge a duplicate into a specific accepted ID and retain the additional evidence. When remedies conflict with an agreed requirement and need a human choice, record the conflict as a decision.

```json
[
  {"id":"j01/intent-alignment/1","action":"accept","reason":"The reachable failure contradicts the acceptance scenario."},
  {"id":"j02/correctness/1","action":"duplicate","of":"j01/intent-alignment/1","reason":"Both arise from clearing the same state before validation."}
]
```

`finalize --decisions decisions.json` records the round verdict. For zero candidates omit the file. Complete or exhaust all jobs first. Partial coverage yields `awaiting-decision`. If no lens succeeded, the verdict is `failed` and the workflow waits for intervention. A repair request with accepted findings and only an inline diff yields `awaiting-decision`. Supply the bounded patch and get an authorized writable target or the user's application result. Preserve the human decision for the next round.

Use `settle --outcome outcome.json` to persist subsequent actions. `status` returns the original `report.verdict`, the workflow `state` and the recorded `outcome`. A clean round closes at finalization. For other dispositions choose the action matching the evidence.

| Action | Required evidence | Result |
| --- | --- | --- |
| `verified` | `changes` and `verification` with the repairs and observed checks. Include `humanDecision` when the round awaited a decision. | Verified minor-only repairs close as `approved`. A major or blocker, or a decision that led to repairs, requires confirmation. |
| `resume` | `humanDecision` and `changes` describing the newly available evidence, restored access or approved recovery. | Resume an awaiting decision or failed review with a new round. |
| `defer` or `stop` | `humanDecision` with the user's instruction. | Close as `inconclusive` and preserve the remaining items. |
| `unverified` | `reason` identifying the repair or verification blocker. | Close as `inconclusive`. |
| `reported` | A review-only request with verified actionable findings. | Close as `reported` after delivering the findings. |

For example, after checking a minor fix supply this outcome.

```json
{"action":"verified","changes":"Preserved the accepted configuration on parse failure.","verification":"UI and batch retries both preserved A on failure and committed B after success."}
```

After a restart use `status`, recover live worker handles and read any existing receipts before dispatching. Leave completed jobs alone. Reclaim an abandoned attempt only after proving the old worker has stopped and no valid reply exists; record its failure, then claim a new ticket. A leftover `lead.lock` contains the lead command PID. Verify that command has exited before removing this one lock. Changed targets invalidate the round; use a new state directory and clearly mark the previous evidence stale.

For a confirmation round use `prepare --previous /private/round-1 --state /private/round-2 --plan updated-plan.json --backend BACKEND`. The next packet includes the previous verdict, outcome, changes and human decision. Keep the agreed target and acceptance criteria. An approved scope for applying a diff-only patch can supply its initial writable paths. Verify only the previous accepted findings and regressions from the repair. Reopen a settled item when new evidence changes its premise. A resumed failed review checks the coverage that was missing.

On the same backend, matching lenses inherit bindings. Verify the worker still belongs to this run and is available before reuse. When the host changes between rounds, probe again, retain the round history and obtain fresh bindings for the selected transport. Keep the selected transport for every attempt within one round.

After three, six or nine lite rounds, obtain permission before passing `--continue-lite`. Record a refusal with `settle` and `stop`. At round ten, a disposition that would need another round closes as `inconclusive`. The previous state remains available after interruption. Older ledgers can finish in place or continue with their original `changes` and `humanDecision` fields. For new ledgers the lead can also supply `changes`, `verification` and an applicable `humanDecision` in the next plan to settle the previous round during preparation. Finish notes, reporting and owned-worker cleanup using the local procedure and backend guide.
