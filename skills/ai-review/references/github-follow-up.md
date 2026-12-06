# Follow a GitHub PR

Use an authenticated GitHub CLI. Resolve the supplied PR or the PR for the current branch; ask for a number if there is none. Distinguish base repository, head repository and push remote on forks. A request to address and follow feedback covers normal replies, resolutions and bounded repairs within the user's permissions. In observe-only mode make no external writes. Approval, merging, changing protections, converting a draft and destructive cleanup require separate authorization.

## Read each round

Run the read-only helper from the installed skill directory (Python 3.9+ and `gh`):

```sh
python3 scripts/pr_state.py --repo OWNER/REPO --pr 42 --details
```

For current-branch discovery, stay in the PR checkout and invoke the script by its installed path. For example, with a user-level shared installation run `python3 "$HOME/.agents/skills/ai-review/scripts/pr_state.py" --details` from the checkout. In PowerShell use `python "$HOME/.agents/skills/ai-review/scripts/pr_state.py" --details`. For another host or project-local installation substitute the actual skill directory.

The snapshot includes head/base, behind count, checks, reactions, review decisions, paginated discussions and latest activity. Without `--details` it omits discussion prose. Read the diff, actual callers and repository requirements for substantive findings. A query error leaves the state unknown. Retry transient failures; keep the last good ledger. A closed or merged PR ends follow-up with its actual state.

Maintain a ledger of thread, review and issue-comment IDs, evidence, revision, disposition, reply and resolution. Compare edited comments as well as new IDs. Include resolved threads in quiet-window calculations. Ignore status-only summaries; triage independent findings in mixed summaries. Check outdated findings against the current implementation.

## Decide and act

Apply the shared dismissal policy and repair guide. Consolidate identical causes but retain the originating threads. Cite the fixing revision or current counterevidence. Seek a decision for a scope expansion, incompatible requirements, weakened controls or an unresolved disagreement.

For accepted fixes use a clean worktree on the correct head. Preserve existing work. Follow applicable tests, signing and contribution rules. Test the failing path and affected consumers before pushing normally. Refresh the head before replying or resolving. If it changed, reassess affected claims. Use the user's or project's language. Pass multiline prose as a file or structured argument.

| Item | Follow-up |
| --- | --- |
| Accepted inline finding, repair verified | Reply with evidence and fixing commit; resolve the thread when authorized. |
| Disproved bot finding | Reply once with grounds and resolve. Reassess later substantive evidence. |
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
- For a behind or conflicting branch, fetch the actual base and head, confirm a clean writable worktree and fast-forward a merely stale local head. Investigate divergent local work. Merge the exact base into the PR head without committing until conflicts are inspected. Preserve both sides' intent. For incompatible intent, binary conflicts or missing authority, abort the attempted merge and identify the decision. Validate, commit per repository rules and push normally. Start a new observation for the new head. Force push, rebase and self-approval are outside ordinary follow-up.
- Recheck both revisions and discussions immediately before closing. Require an open non-draft PR, current base included in head, mergeable with clean/has-hooks status, satisfied review requirements, all reported checks passing or skipped, no unresolved thread or unaddressed substantive comment. If the repository intentionally has no CI, verify that separately before using `--allow-no-checks`.
- In addition, require ten quiet minutes since the latest head commit, external review/comment activity or completed check, **or** a thumbs-up on the PR description with no eyes reaction. After this run syncs the base or resolves conflicts, require the quiet period. Reactions never override CI, unresolved feedback or protection. The snapshot supplies mechanical gates; the reviewer checks the ledger.
- Poll according to outstanding work (typically 30–60 seconds); bound total follow-up at six hours unless the user specifies otherwise. Stop on a confirmed human/permission blocker, user cancellation or closed/merged PR. Requery transient unknown merge states. Preserve a resumable ledger at timeout.
- Report PR URL, final head and base, sync/check results, commits, distinct dispositions, unresolved threads and stop reason. When authorized to clean up after a merge, verify the exact merged head, clean worktrees and absence of later commits. Fast-forward the local base and clean only this PR's owned branch/worktree.
