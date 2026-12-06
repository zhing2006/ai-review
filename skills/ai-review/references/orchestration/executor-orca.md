# Orca multi-window reviews

Use an owned reviewer pane for each active assignment. Orca transports tasks and receipts. The lead owns adjudication and the round ledger.

## Bind the coordinator and allocate panes

1. After the Cindy probe misses, run `orca terminal list --json`. Match the coordinator's handle and workspace. Use `orca orchestration run-current --json` or `run-list --json` to recover the coordinator's existing run. Bind it with `run-use --id RUN`. When there is no suitable run, use `run-create --objective "AI review" --json`. On `run_required`, rebind the same run and recheck the outstanding task before retrying.
2. Claim a ledger job. Generate its full prompt into a private spec file using the [executor](executor.md). Create its task with `orca orchestration task-create --spec-file SPEC --run RUN --json`. Use trusted, properly quoted paths when constructing a pane launch command.
3. Split to the right of the lead first with `orca terminal split --terminal LEAD --direction vertical --command COMMAND --json`. For additional concurrent jobs split owned worker panes, alternating horizontal and vertical by level. If layout capacity is exhausted, open an owned tab using `orca terminal create --title NAME --command COMMAND --json` or queue remaining assignments. Resolve a stale handle by stable leaf ID. After an ambiguous split, locate the returned leaf before allocating again. Escalate trust prompts or permission failures.

## Dispatch the review

**Read-only CLI reviewer.** Launch the following command in the owned pane, substituting absolute paths, the Orca task and run, and the authorized reviewer. The pane process waits up to two minutes for the matching dispatch, runs the reviewer, and returns its full JSON through Orca. Pass the session ID from the previous receipt for a confirmation with the same reviewer.

```sh
node "/installed/ai-review/scripts/orca-executor.mjs" --task "/private/round/j01.json" --orca-task TASK --run RUN --reviewer claude --timeout 600
```

Dispatch with `orca orchestration dispatch --task TASK --to WORKER --run RUN --json`. The pane process matches its ambient handle, task, run and dispatch before calling the read-only reviewer. It sends the result using `worker_done --outcome succeeded` and reports a failed attempt if the reviewer cannot finish. This path works when the reviewer sandbox cannot read Orca's control plane.

**Interactive reviewer with Orca access.** Launch the authorized reviewer TUI as the pane command. Wait for startup with `orca terminal wait --terminal WORKER --for tui-idle --timeout-ms 60000 --json`. Append return instructions to the spec before task creation. Dispatch with `--inject`. The reviewer follows the injected preamble and sends the full JSON as the body of `worker_done`, with exact task/dispatch IDs and the preamble's destination and authorization.

For either path, bind the task ID, `result.dispatch.id`, terminal handle, stable leaf ID, run ID and ownership to the attempt. Check ambiguous writes by request ID before replaying them.

## Collect, resume and release

1. Read `orca orchestration task-list --brief --run RUN --json` and `orca orchestration check --all --types worker_done --run RUN --json` from the coordinator. For the full message use `orca orchestration inbox --terminal run:RUN --run RUN --full --json`. Match the message payload's task and dispatch IDs, outcome, and the body's packet ticket. An automatic notification may refer to the same message. Record it once.
2. On success, verify empty `filesModified` (which can be omitted), validate the target fingerprint and pass the complete body to `record`. Unexpected edits need investigation. On failure, classify the diagnostic in the owned pane through the shared retry rules. A TUI going idle establishes readiness only.
3. For an interactive reviewer, check task progress about every 30–120 seconds. At 30 minutes inspect a bounded terminal read. Allow one additional 15 minutes only if work is progressing. For CLI sessions use the explicit executor timeout. Always look for an already-delivered receipt before replacement.
4. A retry or confirmation gets a fresh Orca task and dispatch. Reuse the assigned live pane or explicit CLI session when possible. If the worker is lost, recover its leaf or close the owned pane and allocate a replacement. Ignore stale dispatch IDs. At terminal cleanup close each owned reviewer with `orca terminal close --terminal WORKER --json`. Preserve borrowed resources, unrelated tabs, worktrees and the coordinator.
