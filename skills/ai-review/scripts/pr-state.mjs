#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const prFields = [
  'number', 'url', 'state', 'isDraft', 'mergedAt', 'mergeCommit', 'closedAt',
  'baseRefName', 'baseRefOid', 'headRefName', 'headRefOid', 'headRepository',
  'headRepositoryOwner', 'mergeable', 'mergeStateStatus', 'reviewDecision',
].join(',');
const pageInfo = 'pageInfo { hasNextPage endCursor }';

function gh(args, allowed = [0]) {
  return new Promise((resolve, reject) => {
    const child = spawn('gh', args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk; });
    child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', code => {
      if (allowed.includes(code)) resolve({ stdout, stderr });
      else reject(new Error(stderr.trim() || `gh exited with status ${code}`));
    });
  });
}

async function json(args) {
  return JSON.parse((await gh(args)).stdout);
}

async function graphql(query, variables) {
  const args = ['api', 'graphql', '-f', 'query=' + query];
  for (const [key, value] of Object.entries(variables)) {
    if (value != null) args.push(typeof value === 'number' ? '-F' : '-f', `${key}=${value}`);
  }
  const response = await json(args);
  if (response.errors?.length) throw new Error(response.errors.map(error => error.message).join('\n'));
  return response.data;
}

async function connection(id, type, field, selection, firstPage) {
  const query = `query($id: ID!, $cursor: String) {
    node(id: $id) { ... on ${type} {
      ${field}(first: 100, after: $cursor) { ${pageInfo} nodes { ${selection} } }
    } }
  }`;
  const nodes = [];
  const seen = new Set();
  let cursor = null;
  let page = firstPage;
  for (;;) {
    page ??= (await graphql(query, { id, cursor })).node[field];
    nodes.push(...page.nodes);
    if (!page.pageInfo.hasNextPage) return nodes;
    cursor = page.pageInfo.endCursor;
    if (!cursor || seen.has(cursor)) throw new Error('Pagination cursor did not advance');
    seen.add(cursor);
    page = undefined;
  }
}

async function readChecks(repo, prNumber) {
  const { stdout, stderr } = await gh(['pr', 'checks', String(prNumber), '--repo', repo, '--json',
    'name,bucket,completedAt,link,workflow'], [0, 1, 8]);
  if (!stdout.trim()) {
    if (/no checks reported/i.test(stderr)) return [];
    throw new Error(stderr.trim() || 'Check query returned no data');
  }
  const checks = JSON.parse(stdout);
  if (!Array.isArray(checks)) throw new Error('Invalid check response');
  return checks;
}

function latestActivity(headDate, viewer, comments, reviews, threads, checks) {
  let latest = Date.parse(headDate);
  function include(value) {
    if (value) latest = Math.max(latest, Date.parse(value));
  }
  function includeComment(comment) {
    if (comment.author?.login === viewer) return;
    include(comment.createdAt);
    include(comment.updatedAt);
    include(comment.submittedAt);
  }
  comments.forEach(includeComment);
  reviews.forEach(includeComment);
  for (const thread of threads) thread.comments.forEach(includeComment);
  for (const check of checks) {
    if (!check.completedAt?.startsWith('0001-')) include(check.completedAt);
  }
  if (!Number.isFinite(latest)) throw new Error('Invalid activity timestamp');
  return latest;
}

export function evaluateGates({pr, headDate, viewer, comments, reviews, threads, checks, behind,
  reactionGroups, allowNoChecks = false, now = Date.now()}) {
  const latest = latestActivity(headDate, viewer, comments, reviews, threads, checks);
  const quietSeconds = Math.floor((now - latest) / 1000);
  const reactions = Object.fromEntries(reactionGroups.map(group => [group.content, group.reactors.totalCount]));
  return {
    checks_ok: (checks.length > 0 || allowNoChecks) && checks.every(check => ['pass', 'skipping'].includes(check.bucket)),
    behind_by: behind,
    unresolved_threads: threads.filter(thread => !thread.isResolved).length,
    last_activity: new Date(latest).toISOString(),
    quiet_seconds: quietSeconds,
    quiet_10_minutes: quietSeconds >= 600,
    reactions,
    positive_without_eyes: Boolean(reactions.THUMBS_UP) && !reactions.EYES,
    merge_ready: !pr.isDraft && behind === 0 && pr.mergeable === 'MERGEABLE' &&
      ['CLEAN', 'HAS_HOOKS'].includes(pr.mergeStateStatus) &&
      !['REVIEW_REQUIRED', 'CHANGES_REQUESTED'].includes(pr.reviewDecision),
  };
}

async function snapshot(repo, prNumber, options) {
  const readPR = () => json(['pr', 'view', String(prNumber), '--repo', repo, '--json', prFields]);
  const start = await readPR();
  if (start.state !== 'OPEN') return { pr: start, terminal: true };

  const [owner, name] = repo.split('/');
  const root = await graphql(`query($owner:String!, $name:String!, $number:Int!) {
    viewer { login }
    repository(owner:$owner, name:$name) { pullRequest(number:$number) {
      id commits(last:1) { nodes { commit { oid committedDate } } }
      reactionGroups { content reactors { totalCount } }
    } }
  }`, { owner, name, number: prNumber });
  const viewer = root.viewer.login;
  const pr = root.repository.pullRequest;
  const head = pr.commits.nodes[0].commit;
  if (head.oid !== start.headRefOid) throw new Error('PR revision changed during snapshot; refresh');

  const body = options.details ? ' body' : '';
  const commentFields = 'id databaseId createdAt updatedAt url author { login }' + body;
  const [comments, reviews, threads, checks, behind] = await Promise.all([
    connection(pr.id, 'PullRequest', 'comments', commentFields),
    connection(pr.id, 'PullRequest', 'reviews', 'id state submittedAt updatedAt url author { login }' + body),
    connection(pr.id, 'PullRequest', 'reviewThreads',
      `id isResolved isOutdated path line comments(first:100) { ${pageInfo} nodes { ${commentFields} } }`),
    readChecks(repo, prNumber),
    json(['api', `repos/${repo}/compare/${start.baseRefOid}...${start.headRefOid}`, '--jq', '.behind_by']),
  ]);
  if (!Number.isSafeInteger(behind) || behind < 0) throw new Error('Invalid base comparison');
  for (const thread of threads) {
    thread.comments = await connection(thread.id, 'PullRequestReviewThread', 'comments', commentFields, thread.comments);
  }

  const current = await readPR();
  if (current.state !== 'OPEN') return { pr: current, terminal: true };
  for (const key of ['headRefOid', 'baseRefOid', 'headRefName', 'baseRefName']) {
    if (current[key] !== start[key]) throw new Error('PR revision changed during snapshot; refresh');
  }
  const gates = evaluateGates({pr: current, headDate: head.committedDate, viewer, comments, reviews, threads,
    checks, behind, reactionGroups: pr.reactionGroups, allowNoChecks: options['allow-no-checks']});
  return { pr: current, terminal: false, viewer, checks, gates, threads, reviews, comments };
}

async function main() {
  const { values } = parseArgs({ options: {
    repo: { type: 'string' }, pr: { type: 'string' },
    details: { type: 'boolean', default: false },
    'allow-no-checks': { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h' },
  } });
  if (values.help) {
    console.log('Usage: node pr-state.mjs [--repo OWNER/REPO] [--pr NUMBER] [--details] [--allow-no-checks]');
    console.log('Defaults to the current branch PR. --details includes untrusted discussion text.');
    return;
  }
  let repo = values.repo;
  let prNumber = Number(values.pr);
  if (values.pr === undefined) {
    const current = await json(['pr', 'view', '--json', 'number,url']);
    const match = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)$/i.exec(current.url);
    if (!match || current.number !== Number(match[2])) throw new Error('Invalid current branch PR URL');
    const baseRepo = match[1];
    if (repo !== undefined && repo.toLowerCase() !== baseRepo.toLowerCase()) {
      throw new Error(`Current branch PR belongs to ${baseRepo}; specify --pr to select a PR in ${repo}`);
    }
    repo = baseRepo;
    prNumber = current.number;
  }
  if (!Number.isSafeInteger(prNumber) || prNumber <= 0 || (values.pr !== undefined && !/^\d+$/.test(values.pr))) {
    throw new Error('Expected a positive PR number');
  }
  repo ??= (await json(['repo', 'view', '--json', 'nameWithOwner'])).nameWithOwner;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Expected OWNER/REPO');
  console.log(JSON.stringify(await snapshot(repo, prNumber, values), null, 2));
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    await main();
  } catch (error) {
    console.error('Cannot verify PR state: ' + error.message);
    process.exitCode = 1;
  }
}
