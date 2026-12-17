import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../skills/ai-review/scripts/review-orchestrator.mjs', import.meta.url));
const finding = {kind: 'actionable', severity: 'major', location: 'config.txt', cause: 'Accepted state was cleared',
  evidence: 'Invalid input clears the previous value', impact: 'The next read returns empty',
  action: 'Commit the value only after validation', verify: 'Retry with invalid input and read the prior value'};

function fixture(t, overrides = {}, backend = 'subagent') {
  const root = mkdtempSync(join(tmpdir(), 'ai-review-round-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  const workspace = join(root, 'workspace');
  mkdirSync(workspace);
  const target = join(workspace, 'config.txt');
  writeFileSync(target, 'accepted');
  const plan = {workspace, domain: 'code', depth: 'lite', mode: 'repair', intent: 'Keep the last valid value',
    paths: ['config.txt'], ...overrides};
  function json(name, value) {
    const file = join(root, name + '.json');
    writeFileSync(file, JSON.stringify(value));
    return file;
  }
  function run(round, action, ...args) {
    const proc = spawnSync(process.execPath, [script, action, '--state', join(root, 'r' + round), ...args],
      {encoding: 'utf8', timeout: 15000});
    if (proc.error) throw proc.error;
    if (proc.status !== 0) throw new Error(proc.stderr || 'Command exited ' + proc.status);
    return JSON.parse(proc.stdout);
  }
  function prepare(round = 1, ...flags) {
    const file = json('plan', {...plan, changes: round === 1 ? '' : 'Moved validation before commit'});
    const prior = round === 1 ? [] : ['--previous', join(root, 'r' + (round - 1))];
    return run(round, 'prepare', '--backend', backend, '--plan', file, ...prior, ...flags);
  }
  function claim(round = 1, job = 'j01') {
    const {task} = run(round, 'claim', '--job', job);
    return JSON.parse(readFileSync(task, 'utf8'));
  }
  function record(round, packet, perspectives) {
    const {runId, job, attempt, fingerprint} = packet;
    const file = json('receipt', {runId, job, attempt, fingerprint, perspectives});
    return run(round, 'record', '--job', job, '--ticket', attempt, '--result', file);
  }
  function reportFinding(round, issue = finding) {
    const packet = claim(round);
    const received = record(round, packet, packet.lenses.map(lens => block(packet, lens, lens === 'correctness' ? [issue] : [])));
    return received.candidates[0].id;
  }
  function finalize(round, decision) {
    return run(round, 'finalize', '--decisions', json('decisions', [decision]));
  }
  function settle(round) {
    return run(round, 'settle', '--outcome', json('outcome', {
      action: 'verified', changes: 'Validated before updating state', verification: 'Retry preserved the prior value',
    }));
  }
  return {target, plan, run, prepare, claim, record, reportFinding, finalize, settle};
}

function block(packet, lens, findings = []) {
  const result = {lens, findings, coverage: 'Checked preservation of the previous value'};
  if (lens === 'intent-alignment') {
    result.checks = packet.requiredChecks.map(id => ({id, status: 'met', evidence: 'Inspected the contract and caller'}));
  }
  return result;
}

const accept = id => ({id, action: 'accept', reason: 'Confirmed on the supported input path'});

test('Cindy asset reviews default to one lite job when depth is omitted', t => {
  const f = fixture(t, {domain: 'assets', depth: undefined, mode: 'review'}, 'cindy');
  assert.deepEqual(f.prepare().jobs.map(j => j.lenses), [['intent-alignment', 'asset-spec']]);
  assert.equal(f.claim().depth, 'lite');
});

test('a review-only agent completes a lite round directly without a worker binding', t => {
  const f = fixture(t, {depth: undefined, mode: 'review'}, 'self');
  const {backend, jobs} = f.prepare();
  assert.equal(backend, 'self');
  assert.deepEqual(jobs.map(j => j.lenses), [['intent-alignment', 'correctness']]);
  const state = f.finalize(1, accept(f.reportFinding(1)));
  assert.equal(state.state, 'needs-attention');
  assert.deepEqual(state.jobs[0].binding, {});
});

for (const overrides of [{mode: 'repair'}, {mode: 'review', depth: 'standard'}, {mode: 'review', depth: 'adversarial'}]) {
  test('direct review rejects ' + JSON.stringify(overrides), t => {
    assert.throws(() => fixture(t, overrides, 'self').prepare(), /Direct review supports only lite depth in review mode/);
  });
}

test('a confirmation round inherits the approved depth when omitted', t => {
  const f = fixture(t, {depth: 'standard'});
  const {jobs} = f.prepare();
  for (const job of jobs) {
    const packet = f.claim(1, job.id);
    const [lens] = packet.lenses;
    f.record(1, packet, [block(packet, lens, lens === 'correctness' ? [finding] : [])]);
  }
  f.finalize(1, accept(f.run(1, 'status').candidates[0].id));
  f.settle(1);
  delete f.plan.depth;
  assert.deepEqual(f.prepare(2).jobs.map(j => j.lenses), jobs.map(j => j.lenses));
  assert.equal(f.claim(2).depth, 'standard');
});

test('standard code review dispatches intent and three independent domain jobs', t => {
  const state = fixture(t, {depth: 'standard'}).prepare();
  assert.deepEqual(state.jobs.map(j => j.lenses), [['intent-alignment'], ['correctness'], ['structure'], ['test-alignment']]);
});

test('partial results preserve valid findings, reassign only missing lenses and reject late tickets', t => {
  const f = fixture(t);
  f.prepare();
  const first = f.claim();
  const partial = f.record(1, first, [block(first, 'correctness', [finding])]);
  assert.equal(partial.jobs[0].status, 'pending');
  assert.deepEqual(partial.jobs[0].remaining, ['intent-alignment']);
  const retry = f.claim();
  assert.notEqual(first.attempt, retry.attempt);
  assert.deepEqual(retry.lenses, ['intent-alignment']);
  assert.throws(() => f.record(1, first, [block(first, 'intent-alignment')]), /Stale attempt/);
  const complete = f.record(1, retry, [block(retry, 'intent-alignment')]);
  assert.equal(complete.jobs[0].status, 'done');
  assert.deepEqual(complete.candidates, partial.candidates);
});

test('a protected finding cannot be dismissed on cost and can be disproved with counterevidence', t => {
  const f = fixture(t);
  f.prepare();
  const id = f.reportFinding(1, {...finding, protection: 'data-integrity'});
  assert.throws(() => f.finalize(1, {id, action: 'dismiss', reason: 'Cost exceeds expected use'}), /counterevidence/);
  assert.throws(() => f.finalize(1, {id, action: 'dismiss', basis: 'disproved', reason: ''}), /evidence-based decision/);
  const state = f.finalize(1, {id, action: 'dismiss', basis: 'disproved', reason: 'The caller rejects invalid input before the update'});
  assert.equal(state.report.verdict, 'approved');
});

test('a diff-only repair with an accepted finding awaits a writable target', t => {
  const f = fixture(t, {paths: [], diff: '-validate(input)\n+clear(previous)'});
  f.prepare();
  const state = f.finalize(1, accept(f.reportFinding(1)));
  assert.equal(state.state, 'awaiting-decision');
});

for (const [severity, expected] of [['minor', 'approved'], ['major', 'confirmation-required']]) {
  test('verified ' + severity + ' repair settles as ' + expected, t => {
    const f = fixture(t);
    f.prepare();
    assert.equal(f.finalize(1, accept(f.reportFinding(1, {...finding, severity}))).state, 'needs-attention');
    writeFileSync(f.target, 'repaired after adjudication');
    assert.equal(f.settle(1).state, expected);
  });
}

test('lite continuation requires permission at round four and closes at round ten', t => {
  const f = fixture(t);
  for (let round = 1; round <= 10; round++) {
    const checkpoint = round > 1 && (round - 1) % 3 === 0;
    if (checkpoint) assert.throws(() => f.prepare(round), /Lite continuation requires user confirmation/);
    const next = f.prepare(round, ...(checkpoint ? ['--continue-lite'] : []));
    assert.equal(next.round, round);
    f.finalize(round, accept(f.reportFinding(round)));
    assert.equal(f.settle(round).state, round === 10 ? 'inconclusive' : 'confirmation-required');
  }
  assert.throws(() => f.prepare(11), /closed|terminal|Ten-round/i);
});

test('target changes invalidate subsequent writes and leave the running assignment intact', t => {
  const f = fixture(t);
  f.prepare();
  const packet = f.claim();
  writeFileSync(f.target, 'changed after dispatch');
  assert.throws(() => f.record(1, packet, packet.lenses.map(lens => block(packet, lens))), /Targets changed/);
  assert.throws(() => f.run(1, 'fail', '--job', 'j01', '--ticket', packet.attempt, '--category', 'terminal', '--reason', 'no access'), /Targets changed/);
  assert.throws(() => f.run(1, 'finalize'), /Targets changed/);
  const outcome = join(dirname(f.target), 'stop.json');
  writeFileSync(outcome, JSON.stringify({action: 'stop', humanDecision: 'End the review'}));
  assert.throws(() => f.run(1, 'settle', '--outcome', outcome), /Targets changed/);
  assert.equal(f.run(1, 'status').jobs[0].status, 'running');
});
