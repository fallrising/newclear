import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {main} from '../bin/office-agent.mjs';

async function fixtures(t) {
  const dir = await mkdtemp(join(tmpdir(), 'office-agent-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  const capture = join(dir, 'child.json');
  const log = [];
  const output = {log: line => log.push(line), error: line => log.push(line)};
  const script = `#!${process.execPath}
const { writeFileSync } = require('node:fs');
writeFileSync(process.env.TEST_CAPTURE, JSON.stringify({
  args: process.argv.slice(2),
  officeEnv: Object.keys(process.env).filter(key => key.startsWith('OFFICE_'))
}));
process.exitCode = Number(process.env.TEST_EXIT);
`;
  const install = (binary, mode = 0o700) => writeFile(join(dir, binary), script, {mode});
  const env = {
    PATH: dir, TEST_CAPTURE: capture, TEST_EXIT: '0',
    OFFICE_URL: 'http://127.0.0.1:8787', OFFICE_TOKEN: 'x'.repeat(40),
    OFFICE_AGENT: 'another-seat', OFFICE_STATUS: 'thinking',
  };
  return {install, capture, env, log, output};
}

test('help, listing, missing executables and non-job commands do not report or launch', async t => {
  const {install, capture, env, output, log} = await fixtures(t);
  const fetcher = t.mock.method(globalThis, 'fetch', async () => assert.fail('unexpected office request'));
  await install('cursor-agent');
  await install('opencode', 0o600);
  assert.equal(await main(['--list'], env, output), 0);
  assert.ok(log.includes('cursor\tprocess\tfound\tcursor-agent'));
  assert.ok(log.includes('opencode\tprocess\tmissing\topencode'));
  assert.ok(log.some(line => line.startsWith('pi\tprocess\t')));
  assert.equal(await main(['--help'], env, output), 0);
  assert.equal(await main(['cursor', '--help'], env, output), 0);
  assert.equal(await main(['opencode', 'run', 'Example job'], env, output), 127);
  for (const args of [
    [], ['codex', '-p', 'Unsupported'], ['cursor', 'login'], ['cursor', 'Interactive prompt'],
    ['cursor', '--version'], ['cursor', '-p', '--help'], ['cursor', '-p', ' '],
    ['cursor', '-p', 'private\0prompt'], ['cursor', '-p', 'Private prompt', '--force'],
    ['cursor', '-p', '--sandbox', 'disabled', 'Private prompt'],
    ['cursor', '-p', '--model', 'first', '--model', 'second', 'Private prompt'],
    ['cursor', '-p', '--model', '--version', 'Private prompt'],
    ['opencode', 'run', '--version'], ['opencode', 'run', '--interactive', 'Private prompt'],
    ['grok', 'agent', 'headless'], ['grok', '-p', 'Private prompt', '--always-approve'],
    ['grok', '-p', '--permission-mode', 'bypassPermissions', 'Private prompt'],
    ['agy', '-p', 'Private prompt', '--dangerously-skip-permissions'], ['pi', '--mode', 'rpc'],
    ['agy', '-p', '--settings', 'relative.json', 'Private prompt'],
    ['agy', '-p', '--print-timeout', 'invalid', 'Private prompt'],
    ['pi', '-p', '--mode', 'rpc', 'Private prompt'],
  ]) {
    assert.equal(await main(args, env, output), 125);
  }
  assert.equal(fetcher.mock.callCount(), 0);
  await assert.rejects(readFile(capture), {code: 'ENOENT'});
  assert.doesNotMatch(log.join('\n'), /Private prompt|private.*prompt/s);
});

test('each host launches its one-shot command and reports only the scoped process result', async t => {
  const {install, capture, env, output} = await fixtures(t);
  const examples = [
    ['cursor', 'cursor-agent', '--print', ['--mode', 'ask', '--sandbox', 'enabled'], 'login'],
    ['agy', 'agy', '-p', ['--sandbox', '--print-timeout', '60s', '--settings', '/private/policy.json'], 'private ; $prompt'],
    ['opencode', 'opencode', 'run', ['--pure', '--agent', 'plan'], 'private ; $prompt'],
    ['grok', 'grok', '--single', ['--permission-mode', 'dontAsk', '--sandbox', 'read-only'], 'login'],
    ['pi', 'pi', '-p', ['--no-tools', '--no-extensions', '--no-skills'], 'private ; $prompt'],
  ];
  const expectedArgs = {
    cursor: ['-p', '--mode', 'ask', '--sandbox', 'enabled', 'agent', '--', 'login'],
    agy: ['--sandbox', '--print-timeout', '60s', '--settings', '/private/policy.json', '-p', 'private ; $prompt'],
    opencode: ['run', '--pure', '--agent', 'plan', 'private ; $prompt'],
    grok: ['--permission-mode', 'dontAsk', '--sandbox', 'read-only', '--single=login'],
    pi: ['-p', '--no-tools', '--no-extensions', '--no-skills', '--', 'private ; $prompt'],
  };
  await Promise.all(examples.map(([, binary]) => install(binary)));
  let reports = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url.endsWith('/state')) {
      return Response.json({mode: 'live', bots: examples.map(([id]) => ({id: id === 'grok' ? 'grok-cli' : id, revision: reports.length}))});
    }
    assert.ok(url.endsWith('/report'));
    const body = JSON.parse(init.body);
    reports.push(body);
    return Response.json({ok: true, revision: reports.length});
  });
  for (const [id, , flag, options, prompt] of examples) {
    reports = [];
    const exit = id === 'grok' ? 7 : 0;
    assert.equal(await main([id, flag, ...options, prompt], {...env, TEST_EXIT: String(exit)}, output), exit);
    assert.deepEqual(JSON.parse(await readFile(capture, 'utf8')), {args: expectedArgs[id], officeEnv: []});
    assert.deepEqual(reports.map(body => body.status), ['terminal', exit ? 'error' : 'done']);
    for (const [index, body] of reports.entries()) {
      assert.deepEqual(Object.keys(body).sort(), ['agentId', 'collaborators', 'eventId', 'expectedRevision', 'status', 'taskType']);
      assert.equal(body.agentId, id === 'grok' ? 'grok-cli' : id);
      assert.equal(body.taskType, 'general');
      assert.equal(body.expectedRevision, index);
      assert.deepEqual(body.collaborators, []);
      assert.ok(!JSON.stringify(body).includes(prompt));
      assert.ok(!JSON.stringify(body).includes('/private/policy.json'));
    }
  }
});
