import { spawn } from 'node:child_process';
import { mkdtemp, open, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const [provider, model, arm, output, profile] = process.argv.slice(2);
const validProfile = process.argv.length === 6 ||
  (process.argv.length === 7 && profile === 'visual-cues' && arm === 'pixels');
const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/;
if (!idPattern.test(provider ?? '') || !idPattern.test(model ?? '') ||
    !['hud', 'pixels'].includes(arm) || !output || !validProfile) {
  throw new Error('Usage: node player-trial.mjs PROVIDER MODEL hud|pixels NEW_OUTPUT.json [visual-cues]');
}
const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'e', 'r'];
const budget = { observations: 12, keysPerBatch: 4, seconds: profile ? 240 : 180 };
const task = 'Play a game and reach the beacon on the eastern bank. Choose the next 1 to 4 keys from ' +
  keys.join(', ') + '. Arrows move, e interacts, r restarts. Reply only with a JSON array of key strings.';

const report = {
  provider, model, arm, seed: 7, budget, outcome: 'running', observations: 0,
  keypresses: 0, failedInteractions: 0, solved: false, steps: []
};
if (profile) {
  report.profile = profile;
  report.formatCorrections = [];
}
function parseKeys(reply) {
  let actions;
  try { actions = JSON.parse(reply); } catch { return null; }
  return Array.isArray(actions) && actions.length > 0 && actions.length <= budget.keysPerBatch &&
    actions.every(key => keys.includes(key)) ? actions : null;
}
const evidence = await open(output, 'wx');
async function checkpoint() {
  const bytes = Buffer.from(JSON.stringify(report, null, 2) + '\n');
  await evidence.write(bytes, 0, bytes.length, 0);
  await evidence.truncate(bytes.length);
}
const started = Date.now();
let cwd, pi, browser, timer;
class TrialError extends Error {}
function fail(code) { throw new TrialError(code); }

function providerFailure(raw) {
  if (/401|403|unauthori[sz]ed|forbidden|no api key|authentication/i.test(raw)) return 'provider_auth';
  if (/429|quota|rate.limit|capacity/i.test(raw)) return 'provider_capacity';
  if (/ECONN|ETIMEDOUT|network|fetch failed/i.test(raw)) return 'provider_network';
  if (/image|vision|modalit/i.test(raw)) return 'provider_modality';
  return 'provider_error';
}

// Pi RPC frames are LF-delimited. Unicode separators inside JSON strings are ordinary text.
async function* events(stream) {
  stream.setEncoding('utf8');
  let buffer = '';
  for await (const chunk of stream) {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, end).trim();
      buffer = buffer.slice(end + 1);
      if (line) yield JSON.parse(line);
    }
  }
  fail('rpc_closed');
}

async function request(reader, command) {
  const id = command.type + '-' + report.observations;
  pi.stdin.write(JSON.stringify({ id, ...command }) + '\n');
  let ack = false, answer, settled = false;
  for (;;) {
    const { value: event, done } = await reader.next();
    if (done) fail('rpc_closed');
    if (event.type === 'response' && event.id === id) {
      if (!event.success) fail(providerFailure(event.error ?? ''));
      if (command.type !== 'prompt') return event.data;
      if (event.data?.disposition === 'handled') fail('prompt_not_started');
      ack = true;
    }
    if (event.type === 'message_end' && event.message?.role === 'assistant') answer = event.message;
    if (event.type === 'agent_settled') settled = true;
    if (ack && settled) {
      if (!answer) fail('missing_model_reply');
      if (answer.provider !== provider || answer.model !== model) fail('reply_model_mismatch');
      if (answer.stopReason === 'error' || answer.stopReason === 'aborted') {
        fail(providerFailure(answer.errorMessage ?? ''));
      }
      return answer.content.filter(c => c.type === 'text').map(c => c.text).join('').trim();
    }
  }
}

async function run() {
  cwd = await mkdtemp(join(tmpdir(), 'ferry-player-'));
  pi = spawn(process.env.PI_BIN ?? 'pi', [
    '--mode', 'rpc', '--provider', provider, '--model', model, '--thinking', 'low',
    '--no-session', '--no-tools', '--no-extensions', '--no-mcp', '--no-skills',
    '--no-context-files', '--no-prompt-templates', '--no-themes', '--no-approve',
    '--system-prompt', 'You are a game player. Follow the game controller instructions.'
  ], { cwd, stdio: ['pipe', 'pipe', 'ignore'] });
  pi.on('error', () => pi.stdout.destroy(new TrialError('pi_launch')));
  pi.stdin.on('error', () => pi.stdout.destroy(new TrialError('rpc_closed')));
  const reader = events(pi.stdout);
  const state = await request(reader, { type: 'get_state' });
  if (state.model?.provider !== provider || state.model?.id !== model) fail('route_mismatch');
  report.actual = { provider: state.model.provider, id: state.model.id, name: state.model.name,
    input: state.model.input, thinking: state.thinkingLevel };
  if (state.thinkingLevel !== 'low') fail('thinking_mismatch');
  const seesImage = state.model.input?.includes('image');
  if (arm === 'pixels' && !seesImage) {
    report.outcome = 'unsupported_image';
    return;
  }
  report.observationType = arm === 'pixels' ? 'image' : (seesImage ? 'image_and_hud' : 'hud_text');
  browser = await chromium.launch({ executablePath: process.env.CHROME,
    channel: process.env.CHROME ? undefined : 'chrome', args: ['--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  await page.goto(new URL('../index.html?seed=7&t=12&hud=0&dpr=1', import.meta.url).href);
  const hud = page.locator('output');
  await page.waitForFunction(() => document.querySelector('output')?.textContent);
  const gl = await page.locator('canvas').evaluate(c => {
    const gl = c.getContext('webgl2');
    if (!gl || gl.isContextLost()) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  });
  if (!gl || await page.locator('footer').isVisible()) fail('invalid_browser');
  report.browser = browser.version();
  report.renderer = gl;
  let observationHUD = await hud.textContent();
  report.initial = observationHUD;
  for (let round = 1; round <= budget.observations; round++) {
    const message = (round === 1 ? task + '\n' : '') + 'Observation ' + round +
      (arm === 'hud' ? '\nHUD: ' + observationHUD : '');
    const command = { type: 'prompt', message };
    if (await page.locator('#fallback').isVisible()) fail('webgl_lost');
    if (seesImage) {
      const bytes = await page.screenshot({ type: 'jpeg', quality: 75 });
      command.images = [{ type: 'image', mimeType: 'image/jpeg', data: bytes.toString('base64') }];
    }
    report.observations++;
    if (profile) {
      await checkpoint();
      console.log('Observation', round, 'executed keys', report.keypresses);
    }
    let actions = parseKeys(await request(reader, command));
    if (!actions && profile && !report.formatCorrections.length) {
      report.formatCorrections.push(round);
      actions = parseKeys(await request(reader, {type:'prompt', message:
        'No keys were executed. Return only a JSON array containing 1 to 4 allowed key strings.'}));
    }
    if (!actions) {
      report.outcome = 'invalid_action';
      return;
    }
    const step = { round, proposed: actions, executed: [] };
    report.steps.push(step);
    const feedback = [];
    for (const key of actions) {
      await page.keyboard.press(key);
      const status = await hud.textContent();
      step.executed.push({ key, status });
      feedback.push(status);
      report.keypresses++;
      if (key === 'e' && status.includes('無法施工')) report.failedInteractions++;
      if (status.includes('第一關完成') && status.includes('7,3') && status.includes('橋 已修')) {
        report.solved = true;
        report.outcome = 'solved';
        return;
      }
    }
    observationHUD = feedback.join('\n');
    await page.waitForTimeout(660);
  }
  report.outcome = 'observation_limit';
}

let interrupt;
const interrupted = new Promise((_, reject) => { interrupt = code => reject(new TrialError(code)); });
const stop = () => interrupt('interrupted');
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
try {
  timer = setTimeout(() => interrupt('timeout'), budget.seconds * 1000);
  await Promise.race([run(), interrupted]);
} catch (error) {
  report.outcome = error instanceof TrialError ? error.message : 'runner_error';
} finally {
  clearTimeout(timer);
  pi?.kill('SIGKILL');
  await browser?.close().catch(() => {});
  if (cwd) await rm(cwd, { recursive: true, force: true });
  report.elapsedMs = Date.now() - started;
  try { await checkpoint(); }
  finally { await evidence.close(); }
}
console.log(report.outcome, report.observations, report.keypresses);
if (!['solved', 'unsupported_image', 'observation_limit', 'invalid_action'].includes(report.outcome)) process.exitCode = 1;
