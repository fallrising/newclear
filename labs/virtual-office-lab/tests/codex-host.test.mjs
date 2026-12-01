import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {tmpdir} from 'node:os';
import {delimiter, join} from 'node:path';
import test from 'node:test';

const bin = new URL('../bin/office-codex.mjs', import.meta.url);
const token = 'c'.repeat(40);
const options = {skip: process.platform === 'win32', timeout: 15000};
const native = String.raw`
const fs = require('node:fs');
const event = value => process.stdout.write(JSON.stringify(value) + '\n');
const item = (type, id, fields) => ({id, type, ...fields});
const completed = {type: 'turn.completed', usage: {
  input_tokens: 10, cached_input_tokens: 1, cache_write_input_tokens: 2,
  output_tokens: 3, reasoning_output_tokens: 1,
}};
const warning = message => event({type: 'item.completed', item: item('error', 'warn', {message})});
const command = (id, status, exit_code) => item('command_execution', id, {
  command: 'PRIVATE-COMMAND', aggregated_output: 'PRIVATE-OUTPUT', status, exit_code,
});
process.stderr.write(JSON.stringify({args: process.argv.slice(2),
  officeVariables: Object.keys(process.env).filter(key => key.toUpperCase().startsWith('OFFICE_')),
  stdin: fs.readFileSync(0, 'utf8')}) + '\n');
const fixture = process.env.FIXTURE;
if (fixture === 'warning') warning('PRIVATE-CONFIG-WARNING');
event({type: 'thread.started', thread_id: 'PRIVATE-THREAD'});
if (fixture !== 'unstarted') event({type: 'turn.started'});
if (fixture === 'cancel') {
  process.on('SIGTERM', () => { event(completed); process.exitCode = 0; clearInterval(waiting); });
  const waiting = setInterval(() => {}, 1000);
  process.stderr.write('READY\n');
} else if (fixture === 'success') {
  for (let n = 0; n < 100; n++) {
    event({type: 'item.started', item: command('cmd-' + n, 'in_progress', null)});
    // Codex can recover a command-level failure within a completed turn.
    event({type: 'item.completed', item: command('cmd-' + n, n ? 'completed' : 'failed', n ? 0 : 1)});
  }
  event({type: 'item.completed', item: item('file_change', 'patch', {
    changes: [{path: 'PRIVATE-PATH', kind: 'update'}], status: 'completed',
  })});
  const search = item('web_search', 'web', {query: 'PRIVATE-QUERY', action: {type: 'other'}});
  event({type: 'item.started', item: search});
  event({type: 'item.completed', item: search});
  const answer = Buffer.from(JSON.stringify({type: 'item.completed', item: item('agent_message', 'answer', {text: 'PRIVATE-ANSWER 字'})}) + '\n');
  process.stdout.write(answer.subarray(0, answer.length - 4));
  setTimeout(() => { process.stdout.write(answer.subarray(answer.length - 4)); event(completed); }, 40);
} else {
  if (fixture === 'missing') process.exit(0);
  if (fixture === 'open-item') event({type: 'item.started', item: command('cmd', 'in_progress', null)});
  if (fixture === 'malformed') process.stdout.write('[invalid PRIVATE-RECORD]\n');
  if (fixture === 'invalid-utf8') process.stdout.write(Buffer.from([0xff, 10]));
  if (fixture === 'oversized') event({type: 'item.completed', item: item('agent_message', 'huge', {text: 'x'.repeat(1024 * 1024)})});
  if (fixture === 'lagged') warning('in-process app-server event stream lagged; dropped 3 events');
  if (fixture === 'failed') event({type: 'turn.failed', error: {message: 'PRIVATE-FAILURE'}});
  if (fixture === 'fatal') event({type: 'error', message: 'PRIVATE-FATAL'});
  if (fixture === 'bad-completion') event({type: 'turn.completed', usage: {}});
  else event(completed);
  if (fixture === 'truncated') process.stdout.write(JSON.stringify({type: 'item.completed', item: item('error', 'warn2', {message: 'PRIVATE-TRUNCATION'})}));
  if (fixture === 'double-turn') { event({type: 'turn.started'}); event(completed); }
  if (fixture === 'nonzero') process.exitCode = 7;
}
`;

async function fixture(t, {slow = false, rejectStatus} = {}) {
  const directory = await mkdtemp(join(tmpdir(), 'office-codex-test-'));
  t.after(() => rm(directory, {recursive: true, force: true}));
  await writeFile(join(directory, 'codex'), `#!${process.execPath}\n${native}`, {mode: 0o700});
  const tokenFile = join(directory, 'token');
  await writeFile(tokenFile, token, {mode: 0o600});
  const reports = [];
  let revision = 0;
  let posting = false;
  const server = createServer(async (req, res) => {
    if (req.method === 'GET' && req.url === '/state') {
      assert.equal(posting, false);
      res.end(JSON.stringify({mode: 'live', bots: [{id: 'codex', revision}]}));
      return;
    }
    assert.equal(posting, false);
    posting = true;
    assert.equal(req.method, 'POST');
    assert.equal(req.url, '/report');
    assert.equal(req.headers.authorization, `Bearer ${token}`);
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString());
    assert.equal(body.expectedRevision, revision);
    assert.equal(body.agentId, 'codex');
    assert.deepEqual(Object.keys(body).sort(), ['agentId', 'collaborators', 'eventId', 'expectedRevision', 'status', 'taskType']);
    assert.equal(body.taskType, 'general');
    assert.deepEqual(body.collaborators, []);
    reports.push(body);
    if (slow) await new Promise(resolve => setTimeout(resolve, 50));
    posting = false;
    if (body.status === rejectStatus) {
      res.writeHead(409);
      res.end();
    } else res.end(JSON.stringify({ok: true, revision: ++revision}));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  });
  return {
    reports,
    async launch(mode, {cancel = false, env = {}, args = ['--ephemeral', '--model', 'test-model', '--', 'PRIVATE-PROMPT']} = {}) {
      reports.length = 0;
      const wrapper = spawn(process.execPath, [bin.pathname, '--', ...args], {
        env: {...process.env, PATH: `${directory}${delimiter}${process.env.PATH}`, FIXTURE: mode,
          OFFICE_URL: `http://127.0.0.1:${server.address().port}`, OFFICE_TOKEN_FILE: tokenFile,
          OFFICE_TOKEN: 'PRIVATE-OVERRIDDEN-TOKEN', OFFICE_STATUS: 'done', OFFICE_AGENT: 'another-agent', ...env},
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      wrapper.stdin.end('PRIVATE-STDIN');
      const stdout = [];
      let stderr = '';
      let signalled = false;
      wrapper.stdout.on('data', chunk => stdout.push(chunk));
      wrapper.stderr.on('data', chunk => {
        stderr += chunk;
        if (cancel && !signalled && stderr.includes('READY')) signalled = wrapper.kill('SIGTERM');
      });
      const timer = setTimeout(() => wrapper.kill('SIGKILL'), 7000);
      try {
        const [code] = await once(wrapper, 'close');
        return {code, stdout: Buffer.concat(stdout).toString(), stderr, signalled, statuses: reports.map(body => body.status)};
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

test('native CLI JSONL stays local while ordered activity stays within a fixed report budget', options, async t => {
  const {launch, reports} = await fixture(t, {slow: true});
  const {code, stdout, stderr, statuses} = await launch('success');
  assert.equal(code, 0);
  assert.deepEqual(statuses, ['thinking', 'terminal', 'coding', 'browsing', 'done']);
  assert.match(stdout, /PRIVATE-ANSWER 字/);
  assert.match(stdout, /PRIVATE-COMMAND/);
  assert.match(stdout, /PRIVATE-PATH/);
  assert.match(stdout, /PRIVATE-QUERY/);
  assert.doesNotMatch(JSON.stringify(reports), /PRIVATE/);
  assert.deepEqual(JSON.parse(stderr), {args: ['exec', '--json', '--ephemeral', '--model', 'test-model', '--', 'PRIVATE-PROMPT'],
    officeVariables: [], stdin: 'PRIVATE-STDIN'});
});

test('incomplete, failed and malformed observations cannot publish done', options, async t => {
  const {launch} = await fixture(t);
  for (const [mode, code] of [
    ['unstarted', 1], ['missing', 1], ['open-item', 1], ['failed', 1], ['fatal', 1], ['malformed', 1],
    ['invalid-utf8', 1], ['oversized', 1], ['lagged', 1], ['bad-completion', 1], ['truncated', 1],
    ['double-turn', 1], ['nonzero', 7],
  ]) {
    const result = await launch(mode);
    assert.equal(result.code, code, mode);
    assert.equal(result.statuses.at(-1), 'error', mode);
    assert.ok(!result.statuses.includes('done'), mode);
    if (mode === 'truncated') assert.match(result.stdout, /PRIVATE-TRUNCATION/);
    if (mode === 'oversized') assert.ok(result.stdout.length > 1024 * 1024);
  }
  const warned = await launch('warning');
  assert.equal(warned.code, 0);
  assert.deepEqual(warned.statuses, ['thinking', 'done']);
});

test('cancellation discards a completed event and exit zero produced by the interrupted child', options, async t => {
  const {launch} = await fixture(t);
  const result = await launch('cancel', {cancel: true});
  assert.equal(result.signalled, true);
  assert.equal(result.code, 143);
  assert.match(result.stdout, /turn\.completed/);
  assert.equal(result.statuses.at(-1), 'error');
  assert.ok(!result.statuses.includes('done'));
});

test('report failures remain failures and final done cannot follow a failed activity update', options, async t => {
  const {launch} = await fixture(t, {rejectStatus: 'thinking'});
  const result = await launch('success');
  assert.equal(result.code, 125);
  assert.deepEqual(result.statuses, ['thinking', 'error']);
  assert.match(result.stderr, /lifecycle report failed/);
  assert.match(result.stdout, /PRIVATE-ANSWER/);
});

test('a launch failure publishes error and preserves the 127 exit code', options, async t => {
  const {launch} = await fixture(t);
  const result = await launch('success', {env: {PATH: '/nonexistent/office-codex-test'}});
  assert.equal(result.code, 127);
  assert.deepEqual(result.statuses, ['error']);
});

test('non-run invocations never launch Codex or publish office events, and stdin remains supported', options, async t => {
  const {launch} = await fixture(t);
  for (const args of [['--help'], ['-V'], ['--version'], ['help'], ['--ephemeral', 'fork'], ['resume'], ['--model', 'test-model', 'review']]) {
    const result = await launch('success', {args});
    assert.equal(result.code, 125, args.join(' '));
    assert.deepEqual(result.statuses, []);
    assert.equal(result.stdout, '');
    assert.doesNotMatch(result.stderr, /PRIVATE-STDIN/);
  }
  const stdin = await launch('warning', {args: ['--model', 'review']});
  assert.equal(stdin.code, 0);
  assert.equal(JSON.parse(stdin.stderr).stdin, 'PRIVATE-STDIN');
  assert.deepEqual(stdin.statuses, ['thinking', 'done']);
  const literal = await launch('warning', {args: ['--', '--help']});
  assert.equal(literal.code, 0);
  assert.equal(JSON.parse(literal.stderr).args.at(-1), '--help');
});
