import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateGates } from '../skills/ai-review/scripts/pr-state.mjs';

const time = minutes => new Date(Date.UTC(2025, 0, 1, 0, minutes)).toISOString();
const comment = (login, minute) => ({author: {login}, createdAt: time(minute)});
const pr = {isDraft: false, mergeable: 'MERGEABLE', mergeStateStatus: 'CLEAN', reviewDecision: 'APPROVED'};
const snapshot = {
  pr, headDate: time(0), now: Date.parse(time(20)), viewer: 'author',
  behind: 0, comments: [], reviews: [], threads: [], reactionGroups: [],
  checks: [{bucket: 'pass', completedAt: time(1)}],
};

test('the quiet window includes resolved threads and excludes the viewer across all discussions', () => {
  const activity = {
    ...snapshot, comments: [comment('author', 19)], reviews: [comment('author', 18)],
    threads: [{isResolved: true, comments: [comment('reviewer', 8), {...comment('reviewer', 9), updatedAt: time(11)},
      comment('author', 17)]}],
  };
  const gates = evaluateGates(activity);
  assert.equal(gates.last_activity, time(11));
  assert.equal(gates.unresolved_threads, 0);
  assert.equal(gates.quiet_seconds, 540);
  assert.equal(gates.quiet_10_minutes, false);
  assert.equal(evaluateGates({...activity, now: Date.parse(time(21))}).quiet_10_minutes, true);
});

test('pending checks with a zero completion timestamp do not reset the clock or pass CI', () => {
  const checks = [...snapshot.checks, {bucket: 'pending', completedAt: '0001-01-01T00:00:00Z'}];
  const gates = evaluateGates({...snapshot, checks});
  assert.equal(gates.last_activity, time(1));
  assert.equal(gates.checks_ok, false);
});

test('an empty CI list requires explicit allow-no-checks', () => {
  assert.equal(evaluateGates({...snapshot, checks: []}).checks_ok, false);
  assert.equal(evaluateGates({...snapshot, checks: [], allowNoChecks: true}).checks_ok, true);
  assert.equal(evaluateGates({...snapshot, checks: [{bucket: 'fail'}], allowNoChecks: true}).checks_ok, false);
});

test('merge readiness respects base synchronization, draft and review decision', () => {
  assert.equal(evaluateGates(snapshot).merge_ready, true);
  assert.equal(evaluateGates({...snapshot, behind: 1}).merge_ready, false);
  assert.equal(evaluateGates({...snapshot, pr: {...pr, isDraft: true}}).merge_ready, false);
  assert.equal(evaluateGates({...snapshot, pr: {...pr, reviewDecision: 'CHANGES_REQUESTED'}}).merge_ready, false);
});
