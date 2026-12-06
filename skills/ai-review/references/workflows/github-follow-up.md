# Follow a GitHub PR

Use an authenticated GitHub CLI. Resolve the supplied PR or discover the current branch's PR. Ask for a number if discovery finds none. On a fork, take the base repository from the PR URL and identify the head repository and push remote separately. A request to address and follow feedback covers normal replies, resolutions and bounded repairs within the user's permissions. Observe-only follow-up is read-only. Approval, merging, changing protections and converting a draft require authorization for those actions.

## Read each round

Run the read-only helper from the installed skill directory with Node.js 20+ and `gh`. It uses only built-in Node modules.

```sh
node scripts/pr-state.mjs --repo OWNER/REPO --pr 42 --details
```

For current-branch discovery, stay in the PR checkout and invoke the script by its installed path. With a user-level shared installation, run `node "$HOME/.agents/skills/ai-review/scripts/pr-state.mjs" --details` in Shell or PowerShell. For another host or project-local installation substitute the actual skill directory.

The snapshot includes head/base, behind count, checks, reactions, review decisions, paginated discussions and latest activity. Without `--details` it omits discussion prose. Read the diff, actual callers and repository requirements for substantive findings. A query error leaves the state unknown. Retry transient failures; keep the last good ledger. A closed or merged PR ends follow-up with its actual state.

Maintain a ledger of thread, review and issue-comment IDs, evidence, revision, disposition, reply and resolution. Compare new and edited comments against it. An open thread whose last comment is your reply stays pending for the reviewer. Reassess when a new comment, an edit or a changed revision affects the finding. If a reply succeeded but resolution failed, retry only the outstanding resolution. Check the thread or PR for an existing reply after an uncertain write or interrupted run. Include resolved threads in quiet-window calculations. Ignore status-only summaries and triage independent findings in mixed summaries. Check outdated findings against the current implementation.

## Decide and act

Apply the [shared dismissal policy](../rules/review-dismissal.md) and [repair guide](../rules/repair.md). Consolidate identical causes, retain every originating thread and reply with the applicable evidence. For an accepted issue, identify the supported trigger, actual impact, fixing revision and verification. For a dismissal, cite the applicable rule and the observed implementation, guard, requirement or check that establishes it. Missing evidence for a required decision belongs in the ledger with the item it prevents judging and a way to verify it.

Seek a decision when a proposed repair exceeds existing authority. Examples include changing public contracts, architecture, persisted data structures, dependencies, build configuration, locking behavior or repository policy, and weakening a gate. Escalate conflicting requirements and a disagreement that persists after two reviewer challenges. Give the evidence, scope of the proposed fix and the option to defer it with an explanation.

For accepted fixes use a clean worktree on the correct head. Preserve existing work. Follow applicable tests, signing and contribution rules. Test the failing path and affected consumers before pushing normally. Refresh the head before replying or resolving. If it changed, reassess affected claims. Use the user's or project's language. Pass multiline prose as a file or structured argument.

| Item | Follow-up |
| --- | --- |
| Accepted inline finding, repair verified | Reply with evidence and fixing commit, then resolve the thread when authorized. |
| Dismissed bot finding | Reply once with the rule and its supporting evidence, then resolve. |
| Disagreed or deferred human finding | Explain and leave the thread open for the reviewer. Seek a decision if disagreement persists. |
| Review body or issue comment | Respond to substantive evidence in a PR comment; record the ID in the ledger. |

For an inline reply use the root comment's numeric `databaseId`; use the GraphQL thread `id` for resolution. Supply the actual repository/PR and verify the result with the next snapshot.

```sh
gh api --method POST repos/OWNER/REPO/pulls/42/comments/COMMENT_ID/replies -F body=@reply.txt
gh api graphql -f query='mutation($id:ID!){resolveReviewThread(input:{threadId:$id}){thread{id isResolved}}}' -f id=THREAD_NODE_ID
gh pr comment 42 --repo OWNER/REPO --body-file reply.txt
```

## Synchronize, verify and finish

- Pending checks: continue monitoring. Failed checks: inspect the specific job logs and repair the cause when in scope. Retry a canceled check once when appropriate; report recurring cancellations and permission/infrastructure blockers.
- For a behind or conflicting branch, fetch the actual base and head. Use a clean, writable worktree for the PR head. Preserve existing changes and any merge or rebase in progress by using a separate worktree. Fast-forward a merely stale local head and investigate diverging commits. Merge the fetched base SHA with `git merge --no-ff --no-commit BASE_SHA`. Inspect conflicting files against both sides' intent. For incompatible intent, binary conflicts or missing authority, record the paths, competing changes and decision, then abort the attempted merge.
- Validate the resolved files and affected behavior. Commit per repository rules when there is a merge to record, then push normally to the actual head branch. If the remote advances and rejects the push, fetch both refs again, inspect and integrate the intervening changes, revalidate and retry. Take a new snapshot and use the new head's checks. Ordinary synchronization preserves published history.
- Recheck both revisions and discussions immediately before closing. Require an open non-draft PR, current base included in head, mergeable with clean/has-hooks status, satisfied review requirements, all reported checks passing or skipped, no unresolved thread or unaddressed substantive comment. If the repository intentionally has no CI, verify that separately before using `--allow-no-checks`.
- In addition, require ten quiet minutes since the latest head commit, external review/comment activity or completed check, **or** a thumbs-up on the PR description with no eyes reaction. After this run syncs the base or resolves conflicts, require the quiet period. Reactions never override CI, unresolved feedback or protection. The snapshot supplies mechanical gates; the reviewer checks the ledger.
- Before waiting, handle actionable feedback and check whether the remaining gates are satisfied. Estimate the next useful observation from the time left in the ten-minute quiet window, the thumbs-up/eyes reactions and the progress or expected completion of pending CI jobs. After base synchronization, use the quiet-window deadline even if reactions are positive. Bound the wait by the remaining six-hour budget unless the user specifies another limit. For a wait longer than the shell default, set the tool deadline above the intended wait or resume from a durable timer. Stop on a confirmed human or permission blocker, user cancellation, or a closed or merged PR. Requery transient unknown merge states and preserve a resumable ledger at timeout.
- Report PR URL, final head and base, sync/check results, commits, distinct dispositions, unresolved threads and stop reason.
