# Review executor (one assignment)

The executor performs one immutable job. A managed worker can review the prompt itself or launch a different, authorized CLI reviewer. Use a different reviewer family from the implementer when available. Preserve the project's trust/permission boundaries. Never send private material to a service without authorization.

**Host worker:** run `node scripts/review-executor.mjs --task JOB.json --prompt` from the installed skill directory. Deliver the output as a structured message or spec file to the selected worker. It includes the evidence policy, domain lenses, repair criteria and a JSON contract with the run ID, job, revision fingerprint and attempt ticket. Workers can read the named target and callers. They return the full JSON to the lead through their host; they never edit the target, ledger or final report. Fail explicitly when there is insufficient access to review.

**CLI reviewer:** when authorized, an executor can run the installed reviewer in the task workspace with the same contract:

```sh
node scripts/review-executor.mjs --task JOB.json --reviewer codex --timeout 600 > response.json
```

Supported reviewer CLIs are `codex` (read-only sandbox), `claude` (plan mode, read/grep/glob only), `pi` (explicit read-only tools, extensions and MCP disabled) and `agy` (sandbox and plan mode). For AGY or any host with enabled write-capable integrations, use a read-only workspace or suitable isolation. Review instructions are not an OS sandbox. The CLI must already be installed and authenticated; `agents` is a discovery directory, not a reviewer executable. Use `--model` only for a model available to that CLI. An optional `--session ID` resumes only the same reviewer and assigned lenses. Never infer the most recent session.

The CLI returns an envelope with provider, actual session ID (when available) and the valid perspective blocks. For a partial reply the lead retains those blocks and retries only the missing lenses. An unreadable envelope or a reply with zero valid blocks fails the attempt. Each intent reviewer records every requested check and refers incomplete acceptance checks to the lead. Match external dispatch IDs as well as the packet ticket. Unexpected worker edits invalidate the read-only review.
