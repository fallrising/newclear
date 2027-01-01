#!/usr/bin/env node
// Credentials arrive through stdin only. This intentionally does not render a browser.
import { readFileSync } from 'node:fs';

const instruction = (...parts) => parts.map(p => `${String(p).length}.${p}`).join(',') + ';';

async function smoke(config) {
  if (!/^ws:\/\/127\.0\.0\.1:[0-9]+\/guacamole$/.test(config.url)) throw new Error('local URL required');
  if (!/^[0-9]+$/.test(config.identifier)) throw new Error('connection identifier required');
  const query = new URLSearchParams({
    token: config.token, GUAC_DATA_SOURCE: 'postgresql', GUAC_TYPE: 'c', GUAC_ID: config.identifier,
    GUAC_WIDTH: '1024', GUAC_HEIGHT: '768', GUAC_DPI: '96', GUAC_IMAGE: 'image/png', GUAC_TIMEZONE: 'UTC',
  });
  return await new Promise((resolve, reject) => {
    const socket = new WebSocket(`${config.url}/websocket-tunnel?${query}`, 'guacamole');
    let buffer = '';
    let elements = [];
    let sent = false;
    let settled = false;
    let sendTimer;
    let finishTimer;
    const timeout = setTimeout(() => finish(false), 40000);
    function finish(ok) {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      clearTimeout(sendTimer);
      clearTimeout(finishTimer);
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(instruction('disconnect'));
        socket.close();
      }
      if (ok) resolve({ ok: true });
      else reject(new Error('tunnel verification failed'));
    }
    function onInstruction(parts) {
      const [opcode, ...args] = parts;
      if (opcode === 'error') {
        // SERVER_ERROR (0x0200) is emitted by the pinned upstream on host-key mismatch.
        finish(config.expectError === true && Number(args[1]) === 0x0200);
      } else if (opcode === 'sync') {
        socket.send(instruction('sync', args[0]));
        if (!sent && !config.expectError) {
          sent = true;
          sendTimer = setTimeout(() => {
            if (socket.readyState !== WebSocket.OPEN) return finish(false);
            for (const character of config.command) {
              const code = character.codePointAt(0);
              socket.send(instruction('key', code, 1));
              socket.send(instruction('key', code, 0));
            }
            socket.send(instruction('key', 0xff0d, 1));
            socket.send(instruction('key', 0xff0d, 0));
            // The Python caller verifies the unique marker inside the fixture.
            finishTimer = setTimeout(() => finish(true), 2000);
          }, 1500);
        }
      } else if (opcode === 'img' || opcode === 'audio' || opcode === 'video') {
        // No decoder is required; consume streams without claiming a rendered image.
        socket.send(instruction('ack', args[0], 'OK', 0));
      } else if (opcode === 'blob') {
        socket.send(instruction('ack', args[0], 'OK', 0));
      }
    }
    socket.addEventListener('message', event => {
      try {
        if (typeof event.data !== 'string') return finish(false);
        buffer += event.data;
        if (buffer.length > 16 * 1024 * 1024) return finish(false);
        while (buffer.length) {
          const dot = buffer.indexOf('.');
          if (dot === -1) break;
          if (!/^[0-9]+$/.test(buffer.slice(0, dot))) return finish(false);
          const length = Number(buffer.slice(0, dot));
          if (!Number.isSafeInteger(length) || length > 16 * 1024 * 1024) return finish(false);
          const end = dot + 1 + length;
          if (buffer.length <= end) break;
          const separator = buffer[end];
          if (separator !== ',' && separator !== ';') return finish(false);
          elements.push(buffer.slice(dot + 1, end));
          buffer = buffer.slice(end + 1);
          if (separator === ';') {
            onInstruction(elements);
            elements = [];
            if (settled) break;
          }
        }
      } catch {
        finish(false);
      }
    });
    socket.addEventListener('error', () => finish(false));
    socket.addEventListener('close', () => finish(false));
  });
}

try {
  const input = readFileSync(0, 'utf8');
  if (input.length > 16384) throw new Error('input too long');
  if (Number(process.versions.node.split('.')[0]) < 24) throw new Error('Node 24 required');
  const result = await smoke(JSON.parse(input));
  process.stdout.write(JSON.stringify(result) + '\n');
} catch {
  process.stderr.write('Guacamole tunnel smoke failed; sensitive details withheld\n');
  process.exitCode = 1;
}
