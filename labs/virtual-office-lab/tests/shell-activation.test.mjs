import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {copyFile, mkdir, mkdtemp, readdir, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const origin = 'http://127.0.0.1:19876';
const options = {skip: process.platform !== 'linux' && 'Bash activation targets Linux'};

const provider = `#!/bin/bash
if [[ -t 0 && -t 1 && -t 2 ]]; then
  printf '%s\\n' TTY >> "$TEST_TRACE"
fi
printf 'provider:%s:%s\\n' "${'$'}{0##*/}" "$PWD" >> "$TEST_TRACE"
printf 'arg:%s\\n' "$@" >> "$TEST_TRACE"
if [[ -n ${'$'}{OFFICE_URL:-} ]]; then
  printf '%s\\n' caller-env >> "$TEST_TRACE"
fi
for name in "${'$'}{!OFFICE_@}"; do
  if [[ $name != OFFICE_URL && $name != OFFICE_RUNTIME_DIR ]]; then
    printf '%s\\n' unexpected-office-variable >> "$TEST_TRACE"
  fi
done
for fd in /proc/$$/fd/*; do
  case "$(readlink -- "$fd")" in
    *.session.lock) printf '%s\\n' lock-leaked >> "$TEST_TRACE" ;;
  esac
done
exit 43
`;

const fixtureSettings = `
import {writeFileSync, appendFileSync} from 'node:fs';
import {join} from 'node:path';
const [action, dir, value] = process.argv.slice(2);
if (action === 'settings-interactive') {
  if (process.env.OFFICE_URL !== process.env.TEST_ORIGIN ||
      process.env.OFFICE_TOKEN_FILE !== join(process.env.TEST_RUNTIME, 'content.token') ||
      process.env.OFFICE_RUNTIME_DIR !== undefined ||
      process.env.OFFICE_TOKEN !== undefined) process.exit(93);
  writeFileSync(join(dir, 'settings.json'), '{}');
} else {
  if (String(value) !== '43' || process.env.OFFICE_URL !== undefined) process.exit(94);
}
appendFileSync(process.env.TEST_TRACE, action + '\\n');
`;

const fixturePresence = `
import {spawnSync} from 'node:child_process';
const [, separator, provider, ...args] = process.argv.slice(2);
if (separator !== '--' || Object.keys(process.env).some(key => key.startsWith('OFFICE_'))) process.exit(95);
process.exit(spawnSync(provider, args, {stdio: 'inherit'}).status ?? 96);
`;

const fixtureCodex = `
import {spawnSync} from 'node:child_process';
import {appendFileSync} from 'node:fs';
import {join} from 'node:path';
const [separator, provider, ...args] = process.argv.slice(2);
if (separator !== '--' || process.env.OFFICE_URL !== process.env.TEST_ORIGIN ||
    process.env.OFFICE_TOKEN_FILE !== join(process.env.TEST_RUNTIME, 'codex.token') ||
    process.env.OFFICE_RUNTIME_DIR !== undefined ||
    process.env.OFFICE_TOKEN !== undefined) process.exit(97);
appendFileSync(process.env.TEST_TRACE, 'codex-adapter\\n');
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('OFFICE_')));
process.exit(spawnSync(provider, args, {stdio: 'inherit', env}).status ?? 98);
`;

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'office shell '));
  t.after(() => rm(root, {recursive: true, force: true}));
  const bin = join(root, 'office bin');
  const providers = join(root, 'provider bin');
  const runtime = join(root, 'runtime files');
  const cwd = join(root, 'workspace files');
  const trace = join(root, 'trace');
  const scenario = join(root, 'scenario.bash');
  await Promise.all([
    mkdir(bin), mkdir(providers), mkdir(runtime, {mode: 0o700}), mkdir(cwd),
  ]);
  await Promise.all([
    ...['office-shell.bash', 'office-shell-run.bash'].map(name =>
      copyFile(new URL(`../bin/${name}`, import.meta.url), join(bin, name))),
    ...['claude', 'codex'].map(name => writeFile(join(providers, name), provider, {mode: 0o700})),
    writeFile(join(bin, 'office-claude.mjs'), fixtureSettings),
    writeFile(join(bin, 'office-claude-presence.mjs'), fixturePresence),
    writeFile(join(bin, 'office-codex-interactive.mjs'), fixtureCodex),
    writeFile(trace, ''),
  ]);
  const env = {
    PATH: `${providers}:${process.env.PATH}`, HOME: root, HISTFILE: '/dev/null', TERM: 'dumb',
    OFFICE_RUNTIME_DIR: runtime, OFFICE_URL: origin,
    TEST_CWD: cwd, TEST_ORIGIN: origin, TEST_RUNTIME: runtime, TEST_TRACE: trace,
    TEST_ACTIVATE: join(bin, 'office-shell.bash'), TEST_SCENARIO: scenario,
  };
  return {
    runtime,
    cwd,
    async run(lines) {
      await writeFile(scenario, lines);
      const result = spawnSync('script', ['-qefc',
        'bash --noprofile --norc -ic \'source "$TEST_SCENARIO"\'', '/dev/null'],
      {cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 5000});
      assert.equal(result.error, undefined);
      assert.equal(result.status, 0, result.stdout + result.stderr);
      return (await readFile(trace, 'utf8')).split('\n').filter(Boolean);
    },
  };
}

test('Bash attach keeps real TTY, cwd, seat credentials and provider arguments isolated', options, async t => {
  const {run, cwd, runtime} = await fixture(t);
  const trace = await run(`
    set -a
    source "$TEST_ACTIVATE" || exit 1
    set +a
    bash -c 'declare -F claude codex' && exit 2
    export OFFICE_TOKEN=caller-secret
    claude --model=fixture --permission-mode plan --tools '' 'an initial prompt'
    [[ $? == 43 ]] || exit 3
    codex --model fixture --sandbox read-only --no-alt-screen -- '-a literal prompt'
    [[ $? == 43 ]] || exit 4
    office_detach
    [[ $(type -t claude) == file && $(type -t codex) == file ]] || exit 5
    [[ ! -v _office_shell_bin ]] || exit 6
  `);
  assert.equal(trace[0], 'settings-interactive');
  assert.equal(trace[1], 'TTY');
  assert.equal(trace[2], `provider:claude:${cwd}`);
  assert.equal(trace[3], 'arg:--settings');
  assert.match(trace[4], /arg:.*\/session\.[A-Za-z0-9]+\/settings\.json$/u);
  assert.deepEqual(trace.slice(5), [
    'arg:--model=fixture', 'arg:--permission-mode', 'arg:plan', 'arg:--tools', 'arg:', 'arg:an initial prompt',
    'finish-interactive', 'codex-adapter', 'TTY', `provider:codex:${cwd}`,
    'arg:--model', 'arg:fixture', 'arg:--sandbox', 'arg:read-only', 'arg:--no-alt-screen', 'arg:--',
    'arg:-a literal prompt',
  ]);
  assert.deepEqual((await readdir(runtime)).sort(), ['codex.session.lock', 'content.session.lock']);
});

test('explicit settings, noninteractive options, piped input and subcommands bypass Office', options, async t => {
  const {run, cwd, runtime} = await fixture(t);
  const trace = await run(`
    source "$TEST_ACTIVATE" "$TEST_RUNTIME" "$TEST_ORIGIN" || exit 1
    claude --settings alternate.json
    [[ $? == 43 ]] || exit 2
    claude -p 'report'
    [[ $? == 43 ]] || exit 3
    claude auth status
    [[ $? == 43 ]] || exit 4
    codex --model fixture exec --json 'hello'
    [[ $? == 43 ]] || exit 5
    codex --help
    [[ $? == 43 ]] || exit 6
    printf 'piped prompt' | codex
    [[ $? == 43 ]] || exit 7
  `);
  assert.deepEqual(trace, [
    'TTY', `provider:claude:${cwd}`, 'arg:--settings', 'arg:alternate.json', 'caller-env',
    'TTY', `provider:claude:${cwd}`, 'arg:-p', 'arg:report', 'caller-env',
    'TTY', `provider:claude:${cwd}`, 'arg:auth', 'arg:status', 'caller-env',
    'TTY', `provider:codex:${cwd}`, 'arg:--model', 'arg:fixture', 'arg:exec', 'arg:--json',
    'arg:hello', 'caller-env',
    'TTY', `provider:codex:${cwd}`, 'arg:--help', 'caller-env',
    `provider:codex:${cwd}`, 'arg:', 'caller-env',
  ]);
  assert.deepEqual(await readdir(runtime), []);
});

test('attach preserves aliases and shares the existing headless seat lock', options, async t => {
  const {run, cwd, runtime} = await fixture(t);
  const trace = await run(`
    alias claude='echo existing'
    source "$TEST_ACTIVATE" && exit 1
    [[ $(type -t claude) == alias ]] || exit 2
    unalias claude
    source "$TEST_ACTIVATE" || exit 3
    exec 9>"$TEST_RUNTIME/content.session.lock"
    flock -n 9 || exit 4
    claude 9>&-
    [[ $? == 1 ]] || exit 5
    flock -u 9
    claude 9>&-
    [[ $? == 43 ]] || exit 6
    flock -n 9 || exit 7
  `);
  assert.equal(trace.filter(line => line === 'settings-interactive').length, 1);
  assert.equal(trace.filter(line => line === `provider:claude:${cwd}`).length, 1);
  assert.deepEqual(await readdir(runtime), ['content.session.lock']);
});
