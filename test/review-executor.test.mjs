import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const executor = fileURLToPath(new URL('../skills/ai-review/scripts/review-executor.mjs', import.meta.url));

async function readReady(file) {
  const end = Date.now() + 10000;
  while (Date.now() < end) {
    try { return JSON.parse(await readFile(file, 'utf8')); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    await delay(25);
  }
  throw new Error('Fixture reviewer did not start');
}

function canConnect(port) {
  return new Promise(resolve => {
    const socket = connect(port, '127.0.0.1');
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('error', error => resolve(error.code !== 'ECONNREFUSED'));
  });
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  test(signal + ' stops the reviewer and its independently running descendant', {
    skip: process.platform === 'win32' && 'POSIX process groups', timeout: 20000,
  }, async t => {
    const dir = await mkdtemp(join(tmpdir(), 'ai-review-signal-'));
    const ready = join(dir, 'ready.json');
    let child, pid;
    t.after(async () => {
      if (child?.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
      if (pid) { try { process.kill(-pid, 'SIGKILL'); } catch (error) { if (error.code !== 'ESRCH') throw error; } }
      await rm(dir, {recursive: true, force: true});
    });
    // The descendant holds a listening socket and no executor pipes. A parent-only kill leaves it reachable.
    await writeFile(join(dir, 'listener.cjs'), [
      "const {createServer} = require('node:net');",
      "const {writeFileSync, renameSync} = require('node:fs');",
      "const server = createServer(socket => socket.end());",
      "server.listen(0, '127.0.0.1', () => {",
      "  writeFileSync('ready.tmp', JSON.stringify({pid: process.ppid, port: server.address().port}));",
      "  renameSync('ready.tmp', 'ready.json');",
      "});",
    ].join('\n'));
    await writeFile(join(dir, 'codex'), [
      '#!/usr/bin/env node',
      "require('node:child_process').spawn(process.execPath, ['listener.cjs'], {stdio: 'ignore'});",
    ].join('\n'), {mode: 0o755});
    const packet = join(dir, 'task.json');
    await writeFile(packet, JSON.stringify({workspace: dir, lenses: ['correctness'], runId: 'run', job: 'j01',
      attempt: 'ticket', fingerprint: 'revision'}));
    child = spawn(process.execPath, [executor, '--task', packet, '--reviewer', 'codex', '--timeout', '60'], {
      env: {...process.env, PATH: dir + delimiter + process.env.PATH}, stdio: ['ignore', 'ignore', 'pipe'],
    });
    let stderr = '';
    child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
    const closed = new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('close', (code, signal) => resolve({code, signal}));
    });
    const listener = await readReady(ready);
    pid = listener.pid;
    assert.equal(await canConnect(listener.port), true);
    assert.equal(child.kill(signal), true);
    const exit = await closed;
    assert.notEqual(exit.code, 0);
    assert.match(stderr, new RegExp(signal));
    assert.throws(() => process.kill(pid, 0), {code: 'ESRCH'});
    assert.equal(await canConnect(listener.port), false);
    pid = undefined;
  });
}
