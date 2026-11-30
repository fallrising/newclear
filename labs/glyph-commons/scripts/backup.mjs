#!/usr/bin/env node
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';

const [, , sourceArg, destArg] = process.argv;
if (!sourceArg || !destArg) {
  console.error('usage: node --experimental-sqlite scripts/backup.mjs <source.sqlite> <dest.sqlite>');
  process.exit(2);
}

const source = resolve(sourceArg);
const dest = resolve(destArg);
if (!existsSync(source)) {
  console.error(`source database not found: ${source}`);
  process.exit(2);
}
mkdirSync(dirname(dest), { recursive: true });

const db = new DatabaseSync(source);
try {
  await backup(db, dest);
} finally {
  db.close();
}

const copy = new DatabaseSync(dest, { readOnly: true });
try {
  const row = copy.prepare('PRAGMA integrity_check').get();
  const value = row ? Object.values(row)[0] : undefined;
  if (value !== 'ok') {
    console.error(`integrity_check failed: ${String(value)}`);
    process.exit(1);
  }
  const revRow = copy.prepare("SELECT rev FROM rooms ORDER BY id LIMIT 1").get();
  console.log(JSON.stringify({ ok: true, dest, integrity: value, firstRoomRev: revRow?.rev ?? null }));
} finally {
  copy.close();
}
