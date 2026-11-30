import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { GlyphDb } from '../src/db.js';
import type { CommandMessage } from '../src/protocol.js';

function cmd(id: string, kind: CommandMessage['kind'], args: unknown = {}): CommandMessage {
  return { v: 1, type: 'cmd', id, kind, args };
}

test('backup script creates an integrity-checked copy with latest rev and command history', () => {
  const dir = mkdtempSync(join(tmpdir(), 'glyph-backup-'));
  const source = join(dir, 'source.sqlite');
  const dest = join(dir, 'backup.sqlite');
  const db = new GlyphDb(source);
  const joined = db.join('backup', 'backup-join-id'.padEnd(32, 'x'));
  const applied = db.apply('backup', joined.actorId, cmd('backup-move', 'move', { dir: 'N' }));
  assert.equal(applied.ok, true);
  assert.equal(applied.rev, 2);
  db.close();

  const result = spawnSync(process.execPath, ['--experimental-sqlite', 'scripts/backup.mjs', source, dest], {
    cwd: process.cwd(),
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const receipt = JSON.parse(result.stdout.trim()) as { ok: boolean; integrity: string; firstRoomRev: number };
  assert.equal(receipt.ok, true);
  assert.equal(receipt.integrity, 'ok');
  assert.equal(receipt.firstRoomRev, 2);

  const copy = new DatabaseSync(dest, { readOnly: true });
  try {
    assert.equal(Object.values(copy.prepare('PRAGMA integrity_check').get() ?? {})[0], 'ok');
    assert.equal(copy.prepare('SELECT rev FROM rooms WHERE id = ?').get('backup')?.rev, 2);
    assert.equal(copy.prepare('SELECT COUNT(*) AS n FROM commands WHERE cmd_id = ?').get('backup-move')?.n, 1);
  } finally {
    copy.close();
  }
});
