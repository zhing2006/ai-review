# ai-review

**English** · [简体中文](README.zh-CN.md)

One [Agent Skill](skills/ai-review/SKILL.md) for local review, root-cause repair and GitHub pull request follow-up. It works with code, specifications, design documents and assets. Findings need a reachable consequence or a specific requirement. Reviews can finish with zero findings.

## Install

Clone this repository and run the Shell or PowerShell installer. Both install directly from the checkout and work offline. The review orchestrator, CLI executor and [PR status helper](skills/ai-review/scripts/pr-state.mjs) use Node.js 20+ with no npm packages. GitHub follow-up also uses Git and an authenticated [GitHub CLI](https://cli.github.com/).

```sh
git clone https://github.com/zhing2006/ai-review.git
cd ai-review
./install.sh --tool all --scope project --project-dir /path/to/project
./install.sh --tool codex,pi,agents --scope user
```

```powershell
git clone https://github.com/zhing2006/ai-review.git
Set-Location ai-review
.\install.ps1 -Tool all -Scope project -ProjectDir 'C:\work\project'
.\install.ps1 -Tool claude,agy -Scope user
```

| Option | Meaning |
| --- | --- |
| `--tool` / `-Tool` | Required. One or more of `claude`, `codex`, `agy`, `pi`, `agents`, or `all`. Use commas or repeat the option. `claude-code` and `.agents` are aliases. |
| `--scope` / `-Scope` | Required. `project` (alias `local`) or `user` (alias `global`). |
| `--project-dir` / `-ProjectDir` | Existing project root. Defaults to the caller's current working directory. |
| `--user-dir` / `-UserDir` | Override the OS home directory for user installation, including sandbox testing. |
| `--dry-run` / `-DryRun` | Show selected destinations and actions without writing. |
| `--replace` / `-Replace` | Explicitly replace a different installed copy of this skill. Inspect local edits first. |

Each selected discovery directory receives the complete skill folder. Hosts sharing a destination get one physical copy. Repeating an identical install leaves it untouched. To update, pull this repository, inspect the changes and run the same installer with `--replace`. To uninstall, remove the installed `ai-review` folder from the destinations shown below; removing a shared copy affects every tool using it.

### Discovery directories

Paths below are parent directories; each contains `ai-review/SKILL.md`. The generic `agents` target explicitly selects the shared convention.

| Tool | Project root | User home | Official reference |
| --- | --- | --- | --- |
| Claude Code | `.claude/skills/` | `~/.claude/skills/` | [Claude Code skills](https://code.claude.com/docs/en/skills#where-skills-live) |
| OpenAI Codex | `.agents/skills/` | `~/.agents/skills/` | [Codex discovery](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills) |
| Google Antigravity CLI (`agy`) | `.agents/skills/` | `~/.gemini/config/skills/` | [Antigravity skill locations](https://antigravity.google/docs/skills/#cli-skill-locations) |
| Pi coding agent | `.agents/skills/` | `~/.agents/skills/` | [Pi skills](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/skills.md) |
| Generic `agents` | `.agents/skills/` | `~/.agents/skills/` | [Agent Skills package format](https://agentskills.io/specification) |

User-level `agy` uses the directory documented for both the CLI and App. No manifest editing or symlink permission is required. Project-level Pi discovery requires a trusted project. Reload skills or start a new session after installation.

## Use

Ask the agent directly or explicitly invoke the skill: Claude Code and AGY use `/ai-review`, Codex accepts `$ai-review`, and Pi accepts `/skill:ai-review`.

- “Review the staged diff against the acceptance criteria. Report only verified problems.”
- “Find why retries lose the previous configuration. Fix the cause and verify both old and new inputs.”
- “Follow GitHub PR #42. Address justified feedback, monitor checks and tell me when it is ready.”
- “Review this design from an adversarial perspective. Report problems that affect user decisions or downstream implementation.”

Local reviews default to `lite`. One independent reviewer checks intent and the primary domain perspective. An agent that only reviews and did not develop the target does this itself without starting another agent. Request `standard` or `adversarial` for additional perspectives in separate jobs.

When a separate reviewer is needed, local review uses the first available backend in this order:

1. [Cindy collaboration](skills/ai-review/references/orchestration/executor-cindy.md) creates reviewers for this review and reuses them for retries and confirmation rounds. Across connected locations and available plugin engines, it prefers a different-family flagship, tries other different-family models next and uses the implementer's exact model last. It reports any same-family fallback.
2. [Orca multi-window](skills/ai-review/references/orchestration/executor-orca.md) dispatches to reviewer panes and matches task and dispatch receipts.
3. [Generic SubAgents](skills/ai-review/references/orchestration/executor-subagent.md) spawns independent reviewers using the host's native worker interface.

The [orchestrator](skills/ai-review/references/orchestration/orchestrator.md) persists revision-bound assignments, retries, decisions and confirmation rounds. A worker uses the [executor](skills/ai-review/references/orchestration/executor.md) to produce a host prompt or invoke an authorized reviewer CLI. PR follow-up can repair, reply, resolve, sync the base and monitor CI when authorized. Approval and merging require separate authorization.

[MIT license](LICENSE).
