#!/usr/bin/env node
import {accessSync, constants, statSync} from 'node:fs';
import {delimiter, dirname, isAbsolute, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {run as runLifecycle} from './office-run.mjs';

const value = 'VALUE';
const settingsPath = 'ABSOLUTE_PATH';
const duration = 'DURATION';
const printFormats = ['text', 'json', 'stream-json'];
const hosts = new Map([
  ['cursor', {binary: 'cursor-agent', modes: ['-p', '--print'], options: {
    '--model': value, '--mode': ['ask', 'plan'], '--sandbox': ['enabled'],
    '--output-format': printFormats,
  }}],
  ['agy', {binary: 'agy', modes: ['-p', '--print', '--prompt'], options: {
    '--model': value, '--mode': ['plan'], '--sandbox': false,
    '--output-format': printFormats, '--disable-slash-commands': false,
    '--settings': settingsPath, '--print-timeout': duration,
  }}],
  ['opencode', {binary: 'opencode', modes: ['run'], options: {
    '--model': value, '--agent': value, '--format': ['default', 'json'], '--pure': false,
  }}],
  ['grok', {binary: 'grok', seat: 'grok-cli', modes: ['-p', '--single'], options: {
    '--model': value, '--permission-mode': ['default', 'plan', 'dontAsk'], '--tools': value,
    '--disallowed-tools': value, '--deny': value, '--no-subagents': false,
    '--sandbox': ['read-only', 'strict'],
    '--disable-web-search': false, '--output-format': ['plain', 'json', 'streaming-json', 'streaming-messages-json'],
  }}],
  ['pi', {binary: 'pi', modes: ['-p', '--print'], options: {
    '--model': value, '--provider': value, '--no-tools': false, '--no-session': false,
    '--offline': false, '--mode': ['text', 'json'], '--no-extensions': false, '--no-skills': false,
  }}],
]);

function executable(id, binary, env) {
  const dirs = env.PATH ? env.PATH.split(delimiter) : [];
  // npm installs can place Pi alongside Node even when Node is exposed by a symlink.
  if (id === 'pi') dirs.push(dirname(process.execPath));
  for (const dir of dirs) {
    if (!isAbsolute(dir)) continue;
    const file = resolve(dir, binary);
    try {
      if (!statSync(file).isFile()) continue;
      accessSync(file, constants.X_OK);
      return file;
    } catch {}
  }
}

function literal(arg) {
  return Boolean(arg?.trim()) && !arg.trimStart().startsWith('-') && !arg.includes('\0');
}

function validValue(arg, rule) {
  if (!literal(arg)) return false;
  if (rule === settingsPath) return isAbsolute(arg);
  if (rule === duration) return /^(?:0|\d+(?:\.\d+)?(?:ms|s|m|h))$/.test(arg);
  return rule === value || rule.includes(arg);
}

function validOptions(args, options) {
  const seen = new Set();
  for (let index = 0; index < args.length; index++) {
    const option = args[index];
    if (seen.has(option) || !Object.hasOwn(options, option)) return false;
    seen.add(option);
    const rule = options[option];
    if (rule === false) continue;
    if (!validValue(args[++index], rule)) return false;
  }
  return true;
}

function providerArgs(id, mode, options, prompt) {
  // Cursor accepts subcommands after global flags. Select the agent explicitly.
  if (id === 'cursor') return ['-p', ...options, 'agent', '--', prompt];
  if (id === 'agy') return [...options, mode, prompt];
  if (id === 'grok') return [...options, `--single=${prompt}`];
  if (id === 'pi') return ['-p', ...options, '--', prompt];
  return [mode, ...options, prompt];
}

function usage(output, id) {
  output('usage: node bin/office-agent.mjs HOST MODE [OPTIONS] "PROMPT"');
  output('       node bin/office-agent.mjs --list');
  for (const [name, {modes, options}] of hosts) {
    if (id && id !== name) continue;
    output(`  ${name} ${modes.join('|')} [OPTIONS] "PROMPT"`);
    if (id) {
      for (const [option, rule] of Object.entries(options)) {
        const values = Array.isArray(rule) ? rule.join('|') : rule;
        output(`    ${option}${values ? ` ${values}` : ''}`);
      }
    }
  }
  output('These hosts report process activity and exit status. done means exit 0.');
  output('Use the native hook integrations for Codex and Claude Code.');
}

export async function main(argv, env = process.env, output = console) {
  const [id, mode] = argv;
  const host = hosts.get(id);
  if ((argv.length === 1 && id === '--help') ||
      (argv.length === 2 && host && mode === '--help')) {
    usage(output.log, mode ? id : undefined);
    return 0;
  }
  if (argv.length === 1 && id === '--list') {
    for (const [name, {binary}] of hosts) {
      const state = executable(name, binary, env) ? 'found' : 'missing';
      output.log(`${name}\tprocess\t${state}\t${binary}`);
    }
    return 0;
  }
  const prompt = argv.at(-1);
  const options = argv.slice(2, -1);
  if (argv.length < 3 || !host?.modes.includes(mode) ||
      !literal(prompt) || !validOptions(options, host.options)) {
    output.error('office-agent: expected a supported one-shot mode and one quoted prompt; see --help');
    return 125;
  }
  const binary = executable(id, host.binary, env);
  if (!binary) {
    output.error(`office-agent: ${host.binary} executable not found`);
    return 127;
  }
  const result = await runLifecycle([host.seat ?? id, '--', binary, ...providerArgs(id, mode, options, prompt)], env);
  if (result.heartbeatFailed) output.error('office-agent: heartbeat interrupted; final lifecycle report succeeded');
  if (!result.reported) output.error('office-agent: lifecycle report failed; public state may be stale');
  return result.exitCode;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(exitCode => {
    process.exitCode = exitCode;
  }).catch(() => {
    console.error('office-agent: lifecycle failed');
    process.exitCode = 125;
  });
}
