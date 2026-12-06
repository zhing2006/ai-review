#!/usr/bin/env node
// Run inside an owned Orca pane. The reviewer reads the target; this process delivers its receipt.
import { spawnSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { execute, providers, readJSON } from './review-executor.mjs';

function orca(args, input) {
  const reply = spawnSync('orca', ['orchestration', ...args, '--json'], {
    input, encoding: 'utf8', windowsHide: true, timeout: 30000, maxBuffer: 16 * 1024 * 1024,
  });
  if (reply.error) throw reply.error;
  if (reply.status !== 0) throw new Error(reply.stderr.trim() || 'Orca command failed');
  const message = JSON.parse(reply.stdout);
  if (!message.ok) throw new Error('Orca did not acknowledge the command');
  return message.result;
}

async function run(v) {
  const pane = process.env.ORCA_TERMINAL_HANDLE;
  if (!pane || !v.task || !v.run || !v['orca-task'] || !providers.includes(v.reviewer)) {
    throw new Error('Run inside the assigned Orca pane with --task, --orca-task, --run and --reviewer');
  }
  const packet = await readJSON(v.task);
  const deadline = Date.now() + 120000;
  let dispatch;
  while (Date.now() < deadline) {
    const current = orca(['dispatch-show', '--task', v['orca-task'], '--from', pane]).dispatch;
    if (current?.assignee_handle === pane && current.task_id === v['orca-task'] &&
        current.run_id === v.run && !current.completed_at) {
      dispatch = current;
      break;
    }
    await delay(1500);
  }
  if (!dispatch) throw new Error('Timed out waiting for a matching Orca dispatch');
  let body, outcome;
  try {
    body = await execute(packet, v.reviewer, v);
    outcome = 'succeeded';
  } catch (error) {
    // Vendor diagnostics may include private workspace data. Keep details in the owned pane.
    console.error(error.message);
    body = { runId: packet.runId, job: packet.job, attempt: packet.attempt, fingerprint: packet.fingerprint,
      failure: error.malformed ? 'Malformed reviewer response' : 'Reviewer could not complete the assignment' };
    outcome = 'failed';
  }
  // Keep a recoverable copy in the owned pane if delivery returns an ambiguous error.
  const serialized = JSON.stringify(body);
  console.log(serialized);
  orca(['send', '--type', 'worker_done', '--subject', 'AI review receipt', '--task-id', v['orca-task'],
    '--dispatch-id', dispatch.id, '--from', pane, '--outcome', outcome, '--body-file', '-'], serialized);
  if (outcome === 'failed') process.exitCode = 1;
}

try {
  const { values } = parseArgs({ options: {
    task: { type: 'string' }, 'orca-task': { type: 'string' }, run: { type: 'string' },
    reviewer: { type: 'string' }, timeout: { type: 'string' }, session: { type: 'string' },
    model: { type: 'string' }, help: { type: 'boolean', short: 'h' },
  } });
  if (values.help) console.log('node orca-executor.mjs --task JOB.json --orca-task TASK --run RUN --reviewer codex|claude|pi|agy [--timeout SECONDS] [--session ID] [--model ID]');
  else await run(values);
} catch (error) { console.error(error.message); process.exitCode = 1; }
