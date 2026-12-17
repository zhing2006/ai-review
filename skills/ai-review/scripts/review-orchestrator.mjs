#!/usr/bin/env node
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, mkdir, open, readdir, readlink, realpath, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { inspectResult, intentChecks, readJSON } from './review-executor.mjs';

const show = value => console.log(JSON.stringify(value, null, 2));
const domainLenses = {
  code: { generic: ['correctness', 'structure', 'test-alignment', 'concurrency', 'boundaries', 'rollback', 'compatibility', 'test-gaps'] },
  design: {
    generic: ['source-consistency', 'implementability', 'user-experience', 'conflicting-contracts', 'edge-states', 'dependencies', 'comprehension', 'incentives-and-misuse'],
    concept: ['stage-consistency', 'audience-fit', 'user-experience', 'differentiation', 'experience-progression', 'playtest-evidence', 'comprehension'],
    feature: ['feature-rubric', 'conflicting-contracts', 'implementability', 'edge-states', 'dependencies', 'comprehension', 'incentives-and-misuse', 'user-experience'],
  },
  assets: {
    generic: ['asset-spec', 'visual-consistency', 'export-and-runtime', 'accessibility'],
    ux: ['ux-contract', 'task-flow', 'visual-consistency', 'export-and-runtime', 'accessibility'],
  },
};
const backends = ['self', 'cindy', 'orca', 'subagent'];
const protectedCategories = new Set(['security','data-integrity','irreversible-action','binding-requirement']);

function inside(parent, child) {
  const rel = path.relative(parent, child);
  return !rel || (!path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep));
}

async function fingerprint(plan) {
  const hash = createHash('sha256');
  hash.update(JSON.stringify([plan.intent, plan.constraints, plan.focus, plan.diff, plan.paths]));
  // Keep fingerprints valid for older round ledgers.
  if (plan.evidencePaths !== undefined) {
    hash.update(JSON.stringify([plan.mode, plan.requirements, plan.evidencePaths]));
  }
  async function visit(file) {
    const stat = await lstat(file);
    const label = path.relative(plan.workspace, file);
    if (stat.isSymbolicLink()) {
      hash.update(JSON.stringify(['link', label, await readlink(file)]));
    } else if (stat.isDirectory()) {
      hash.update(JSON.stringify(['dir', label]));
      for (const name of (await readdir(file)).sort()) {
        if (name !== '.git') await visit(path.join(file, name));
      }
    } else if (stat.isFile()) {
      const content = createHash('sha256');
      for await (const chunk of createReadStream(file)) content.update(chunk);
      hash.update(JSON.stringify(['file', label, content.digest('hex')]));
    } else throw new Error('Unsupported target type: ' + label);
  }
  for (const file of [...plan.paths, ...(plan.evidencePaths || [])]) {
    const target = path.resolve(plan.workspace, file);
    const actual = await realpath(target);
    if (!inside(plan.workspace, actual)) throw new Error('Target link escapes the workspace: ' + file);
    await visit(target);
    if (actual !== target) await visit(actual);
  }
  return hash.digest('hex');
}

async function atomic(file, value) {
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    await writeFile(tmp, JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    await rename(tmp, file);
  } finally { await unlink(tmp).catch(error => { if (error.code !== 'ENOENT') throw error; }); }
}

function missingLenses(job) {
  const completed = new Set((job.result?.perspectives || []).map(block => block.lens));
  return job.lenses.filter(lens => !completed.has(lens));
}

function packet(run, job) {
  const lenses = missingLenses(job);
  return { runId: run.id, round: run.round, job: job.id,
    attempt: job.ticket, fingerprint: run.fingerprint, lenses, ...run.plan,
    ...(run.schemaVersion >= 2 && lenses.includes('intent-alignment') ? {requiredChecks: intentChecks(run.plan)} : {}),
    previous: run.previous };
}

function workflowState(run) {
  if (run.outcome) return run.outcome.state;
  if (run.report?.verdict === 'failed') return 'failed-waiting-decision';
  return run.report?.verdict || 'in-progress';
}

async function resolvePaths(entries, workspace, statePath) {
  if (!Array.isArray(entries)) throw new Error('paths and evidencePaths must be arrays');
  const paths = [];
  for (const entry of entries) {
    if (typeof entry !== 'string' || !entry.trim()) throw new Error('Invalid path in the review plan');
    const absolute = path.resolve(workspace, entry);
    const actual = await realpath(absolute);
    if (!inside(workspace, absolute) || !inside(workspace, actual) ||
        inside(absolute, statePath) || inside(actual, statePath)) {
      throw new Error('Path must be inside the workspace and separate from round state: ' + entry);
    }
    paths.push(path.relative(workspace, absolute) || '.');
  }
  return [...new Set(paths)].sort();
}

async function prepare(dir, options) {
  if (!backends.includes(options.backend)) throw new Error('Select self for a direct review or the probed backend: cindy, orca or subagent');
  const input = await readJSON(options.plan);
  const prior = options.previous ? await readJSON(path.join(options.previous, 'round.json')) : null;
  const workspace = await realpath(path.resolve(input.workspace || '.'));
  const depth = input.depth || prior?.plan.depth || 'lite';
  const domain = input.domain || 'code', variant = input.variant || 'generic';
  if (!Object.hasOwn(domainLenses, domain) || !Object.hasOwn(domainLenses[domain], variant) ||
      !['lite','standard','adversarial'].includes(depth)) throw new Error('Invalid domain, variant or depth');
  if (typeof input.intent !== 'string' || !input.intent.trim() || !Array.isArray(input.paths ?? [])) throw new Error('Specify intent and a paths array or diff');
  if (typeof (input.diff ?? '') !== 'string') throw new Error('diff must be text');
  const statePath = path.join(await realpath(path.dirname(dir)), path.basename(dir));
  const paths = await resolvePaths(input.paths ?? [], workspace, statePath);
  const evidencePaths = await resolvePaths(input.evidencePaths ?? prior?.plan.evidencePaths ?? [], workspace, statePath);
  const requirements = input.requirements ?? prior?.plan.requirements ?? [];
  const constraints = input.constraints ?? prior?.plan.constraints ?? [];
  const mode = input.mode ?? prior?.plan.mode ?? 'review';
  for (const entries of [constraints, requirements]) {
    if (!Array.isArray(entries) || entries.some(item => typeof item !== 'string' || !item.trim())) {
      throw new Error('requirements and constraints must be arrays of text');
    }
  }
  if (!['review','repair'].includes(mode)) throw new Error('mode must be review or repair');
  if (options.backend === 'self' && (depth !== 'lite' || mode !== 'review')) {
    throw new Error('Direct review supports only lite depth in review mode; select a separate reviewer');
  }
  if (!paths.length && !input.diff?.trim()) throw new Error('Empty review target');
  const plan = { workspace, depth, domain, variant, mode, paths, evidencePaths, requirements, diff: input.diff || '',
    intent: input.intent, constraints, focus: input.focus || '', changes: input.changes || '' };
  let previous = null, round = 1, priorJobs = [];
  if (prior) {
    const state = workflowState(prior);
    if (['approved','inconclusive','reported'].includes(state)) throw new Error('Start a fresh review after a terminal round');
    const humanDecision = input.humanDecision?.trim() || prior.outcome?.humanDecision || '';
    plan.changes ||= prior.outcome?.changes || '';
    if (!prior.report || !plan.changes.trim()) throw new Error('Continuation requires an adjudicated round and a changes or recovery summary');
    const approvedDiffTarget = prior.report.verdict === 'awaiting-decision' && !prior.plan.paths.length && prior.plan.diff && humanDecision;
    if (prior.plan.workspace !== workspace || prior.plan.domain !== domain || (prior.plan.variant || 'generic') !== variant ||
        prior.plan.depth !== depth ||
        (!approvedDiffTarget && JSON.stringify(prior.plan.paths) !== JSON.stringify(plan.paths))) {
      throw new Error('Continuation must use the agreed target paths, workspace, domain and depth');
    }
    const changedIntent = prior.plan.intent !== plan.intent || JSON.stringify(prior.plan.constraints) !== JSON.stringify(plan.constraints) ||
      JSON.stringify(prior.plan.requirements || []) !== JSON.stringify(requirements);
    if (changedIntent && !humanDecision) throw new Error('Changed requirements need the approved human decision');
    if (prior.plan.mode === 'review' && mode === 'repair' && !humanDecision) throw new Error('A review-only scope needs user authorization to switch to repairs');
    if (['awaiting-decision','failed-waiting-decision'].includes(state) && !humanDecision) {
      throw new Error('Record the human decision or approved recovery before continuing');
    }
    if (prior.schemaVersion >= 2 && !prior.outcome) {
      const recover = ['failed','awaiting-decision'].includes(prior.report.verdict) && humanDecision && !input.verification;
      if (!recover && !input.verification?.trim()) throw new Error('Record verified repairs or an approved recovery using settle before continuation');
      const detail = {action: recover ? 'resume' : 'verified', changes: plan.changes, verification: input.verification, humanDecision};
      const saved = await command('settle', {state: options.previous, detail});
      prior.outcome = saved.outcome;
      if (saved.state !== 'confirmation-required') throw new Error('Prior round closed as ' + saved.state);
    }
    round = prior.round + 1;
    if (round > 10) throw new Error('Ten-round limit; report inconclusive');
    if (depth === 'lite' && (round - 1) % 3 === 0 && !options['continue-lite']) throw new Error('Lite continuation requires user confirmation');
    previous = { runId: prior.id, fingerprint: prior.fingerprint, backend: prior.backend, report: prior.report,
      outcome: prior.outcome || null, humanDecision };
    if (prior.backend === options.backend) priorJobs = prior.jobs;
  }
  const lenses = domainLenses[domain][variant];
  const selected = depth === 'lite' ? [lenses[0]] : depth === 'standard' ? lenses.slice(0, domain === 'assets' ? 2 : 3) : lenses;
  const all = ['intent-alignment', ...selected];
  const groups = depth === 'lite' ? [all] : all.map(lens => [lens]);
  const jobs = groups.map((group, i) => ({
    id: 'j' + String(i + 1).padStart(2, '0'), lenses: group, status: 'pending', attempts: 0, malformed: 0,
    binding: priorJobs.find(j => JSON.stringify(j.lenses) === JSON.stringify(group))?.binding ?? {}, ticket: null,
  }));
  const run = { schemaVersion: 2, id: randomUUID(), round, backend: options.backend, fingerprint: await fingerprint(plan), plan, jobs, previous, report: null };
  await mkdir(dir, { mode: 0o700 }); // A new round never overwrites an existing ledger.
  await atomic(path.join(dir, 'round.json'), run);
  return overview(run);
}

function overview(run) {
  const candidates = [];
  for (const job of run.jobs) {
    for (const block of job.result?.perspectives || []) {
      block.findings.forEach((finding, i) => candidates.push({ ...finding, id: job.id + '/' + block.lens + '/' + (i + 1) }));
    }
  }
  return { runId: run.id, round: run.round, backend: run.backend, fingerprint: run.fingerprint,
    jobs: run.jobs.map(job => ({id: job.id, lenses: job.lenses, remaining: missingLenses(job), status: job.status,
      attempts: job.attempts, ticket: job.ticket, binding: job.binding, reason: job.reason})),
    candidates, report: run.report, state: workflowState(run), outcome: run.outcome || null };
}

function failJob(job, category, reason) {
  if (!['transient','malformed','terminal'].includes(category) || !reason?.trim()) throw new Error('Give failure type and reason');
  if (category === 'malformed') job.malformed++;
  job.reason = reason;
  job.status = category === 'terminal' || job.attempts >= 3 || job.malformed >= 2 ? 'failed' : 'pending';
}

function adjudicate(run, decisions) {
  if (run.jobs.some(job => !['done','failed'].includes(job.status))) throw new Error('Pending or running jobs remain');
  if (!Array.isArray(decisions)) throw new Error('Decisions must be an array');
  const candidates = new Map(overview(run).candidates.map(f => [f.id, f]));
  const byId = new Map(decisions.map(d => [d.id, d]));
  if (candidates.size !== decisions.length || byId.size !== decisions.length) throw new Error('Decide every candidate exactly once');
  const findings = [], dismissed = [], duplicates = [];
  for (const [id,f] of candidates) {
    const d = byId.get(id);
    if (!d || !d.reason?.trim()) throw new Error('Missing evidence-based decision for ' + id);
    if (d.action === 'accept') {
      if (d.kind && !['actionable','decision'].includes(d.kind)) throw new Error('Invalid final disposition');
      findings.push({ ...f, kind: d.kind || f.kind, assessment: d.reason });
    } else if (d.action === 'dismiss') {
      if (protectedCategories.has(f.protection) && d.basis !== 'disproved') {
        throw new Error('Disproving the protected finding requires basis=disproved and counterevidence: ' + id);
      }
      dismissed.push({ id, reason: d.reason, ...(d.basis ? {basis: d.basis} : {}) });
    }
    else if (d.action === 'duplicate' && byId.get(d.of)?.action === 'accept' && candidates.has(d.of)) {
      duplicates.push({id, of: d.of, evidence: f.evidence, reason: d.reason});
    } else throw new Error('Invalid decision or canonical finding for ' + id);
  }
  const failures = run.jobs.filter(job => job.status === 'failed').map(job => ({ job: job.id, lenses: missingLenses(job), reason: job.reason }));
  const accepted = new Map(findings.map(finding => [finding.id, finding]));
  for (const duplicate of duplicates) accepted.set(duplicate.id, accepted.get(duplicate.of));
  const perspectives = run.jobs.flatMap(job => job.lenses.map(lens => {
    const block = job.result?.perspectives.find(item => item.lens === lens);
    if (!block) return {lens, verdict:'failed', reason:job.reason};
    const ids = block.findings.map((_, i) => job.id + '/' + lens + '/' + (i + 1)).filter(id => accepted.has(id));
    const verdict = ids.some(id => accepted.get(id).kind === 'decision') ? 'awaiting-decision' :
      ids.length ? 'needs-attention' : 'approved';
    return {lens, verdict, accepted:ids};
  }));
  const noReviewedLens = !run.jobs.some(job => job.result?.perspectives?.length);
  const needsWritableTarget = run.plan.mode === 'repair' && !run.plan.paths.length && findings.length > 0;
  const verdict = failures.length && noReviewedLens ? 'failed' :
    failures.length || needsWritableTarget || findings.some(f => f.kind === 'decision') ? 'awaiting-decision' :
    findings.length ? 'needs-attention' : 'approved';
  return { verdict, perspectives, findings, duplicates, dismissed, failures };
}

function settle(run, input) {
  const {action, changes = '', verification = '', humanDecision = '', reason = ''} = input;
  if (![changes, verification, humanDecision, reason].every(value => typeof value === 'string')) {
    throw new Error('Outcome evidence must be text');
  }
  const detail = {action, changes, verification, humanDecision, reason};
  if (run.outcome && Object.entries(detail).every(([key,value]) => run.outcome[key] === value)) return;
  const terminal = ['approved','inconclusive','reported'].includes(workflowState(run));
  if (terminal) throw new Error('Review already closed as ' + workflowState(run));
  const verdict = run.report?.verdict;
  const needsDecision = ['awaiting-decision','failed'].includes(verdict);
  let state;
  switch (action) {
    case 'verified': {
      if (!['needs-attention','awaiting-decision'].includes(verdict) || !changes.trim() || !verification.trim()) {
        throw new Error('Verified repairs require accepted findings, a changes summary and verification evidence');
      }
      if (needsDecision && !humanDecision.trim()) throw new Error('Supply the human decision that authorized the repair');
      const needsConfirmation = needsDecision || run.report.findings.some(finding => finding.severity !== 'minor');
      state = needsConfirmation ? 'confirmation-required' : 'approved';
      break;
    }
    case 'resume':
      if (!needsDecision || !humanDecision.trim() || !changes.trim()) throw new Error('Recovery requires a pending decision, the human decision and a recovery summary');
      state = 'confirmation-required';
      break;
    case 'defer':
    case 'stop':
      if (!humanDecision.trim()) throw new Error('Record the human decision to defer or stop');
      state = 'inconclusive';
      break;
    case 'unverified':
      if (!reason.trim()) throw new Error('Record why the repair or verification cannot proceed');
      state = 'inconclusive';
      break;
    case 'reported':
      if (run.plan.mode !== 'review' || verdict !== 'needs-attention') throw new Error('Only verified actionable findings in review-only mode may close as reported');
      state = 'reported';
      break;
    default: throw new Error('Unknown outcome action');
  }
  if (state === 'confirmation-required' && run.round >= 10) state = 'inconclusive';
  run.outcome = {...detail, state};
}

async function command(action, v) {
  const dir = path.resolve(v.state), file = path.join(dir, 'round.json');
  if (action === 'prepare') return prepare(dir, v);
  if (action === 'status') return overview(await readJSON(file));
  // Only the lead mutates the ledger. Short commands release the lock before workers run.
  const lockPath = path.join(dir, 'lead.lock');
  const lock = await open(lockPath, 'wx', 0o600);
  try {
    await lock.writeFile(String(process.pid));
    const run = await readJSON(file);
    // After adjudication, settlement records repairs against the reviewed revision.
    if (!run.report && await fingerprint(run.plan) !== run.fingerprint) throw new Error('Targets changed during review; discard stale results and prepare a fresh round');
    if (action === 'settle') {
      settle(run, v.detail || await readJSON(v.outcome));
      await atomic(file, run);
      return overview(run);
    }
    if (run.outcome) throw new Error('Review closed or awaiting a confirmation round; read status');
    if (run.report) throw new Error('Round already finalized; read status or prepare a confirmation round');
    const job = run.jobs.find(j => j.id === v.job);
    if (action === 'finalize') run.report = adjudicate(run, v.decisions ? await readJSON(v.decisions) : []);
    else {
      if (!job) throw new Error('Unknown job; see status');
      if (action === 'claim') {
        if (job.status !== 'pending') throw new Error('Only a pending job can be claimed');
        job.attempts++; job.ticket = randomUUID(); job.status = 'running'; delete job.reason;
        await atomic(path.join(dir, job.id + '.json'), packet(run, job));
      } else {
        if (job.status !== 'running' || !v.ticket || job.ticket !== v.ticket) throw new Error('Stale attempt or job is not running');
        if (action === 'bind') {
          const binding = await readJSON(v.binding);
          if (!binding || typeof binding !== 'object' || Array.isArray(binding)) throw new Error('Invalid backend binding');
          job.binding = {...job.binding, ...binding};
        } else if (action === 'record') {
          const envelope = await readJSON(v.result);
          const result = envelope.result ?? envelope;
          if (result.attempt && result.attempt !== job.ticket) throw new Error('Ignoring a receipt from an earlier attempt');
          try {
            const task = packet(run, job);
            const {valid, missing} = inspectResult(task, result);
            const blocks = [...(job.result?.perspectives || []), ...valid];
            job.result = {runId: run.id, job: job.id, fingerprint: run.fingerprint, attempt: job.ticket,
              perspectives: job.lenses.map(lens => blocks.find(block => block.lens === lens)).filter(Boolean)};
            job.blockTickets ||= {};
            for (const block of valid) job.blockTickets[block.lens] = job.ticket;
            if (envelope.session) job.binding = {...job.binding, session: envelope.session, reviewer: envelope.provider};
            if (missing.length) failJob(job, 'malformed', 'Missing or invalid perspectives: ' + missing.join(', '));
            else job.status = 'done';
          } catch (error) { failJob(job, 'malformed', error.message); }
        } else if (action === 'fail') failJob(job, v.category, v.reason);
        else throw new Error('Unknown command: ' + action);
      }
    }
    await atomic(file, run);
    return action === 'claim' ? { job: job.id, ticket: job.ticket, task: path.join(dir, job.id + '.json'), binding: job.binding }
      : overview(run);
  } finally { await lock.close(); await unlink(lockPath); }
}

try {
  const [action, ...args] = process.argv.slice(2);
  const { values } = parseArgs({ args, options: Object.fromEntries(
    ['state','plan','previous','backend','job','ticket','result','binding','category','reason','decisions','outcome'].map(k => [k,{type:'string'}])
    .concat([['continue-lite',{type:'boolean'}],['help',{type:'boolean',short:'h'}]])) });
  if (values.help || !action || action === '--help' || action === '-h') {
    console.log('node review-orchestrator.mjs prepare|status|claim|bind|record|fail|finalize|settle --state DIR');
    console.log('prepare --backend self|cindy|orca|subagent --plan FILE [--previous DIR] [--continue-lite]');
    console.log('claim --job ID; bind/record/fail --job ID --ticket ID --binding FILE / --result FILE / --category TYPE --reason TEXT');
    console.log('finalize [--decisions FILE]; settle --outcome FILE; status is read-only.');
  } else {
    if (!values.state) throw new Error('Specify --state DIR');
    show(await command(action, values));
  }
} catch (error) { console.error(error.message); process.exitCode = 1; }
