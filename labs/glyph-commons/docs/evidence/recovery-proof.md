# Recovery proof follow-up

Date: 2026-11-30

This follow-up closes the evidence gaps called out after the first playable merge. Runtime secrets remain redacted; no real joinId or token values are logged. Replay fixtures use synthetic joinIds.

## New automated coverage

Run from `labs/glyph-commons`:

```bash
npm run build
npm test
```

Observed locally on Node v23.11 with `--experimental-sqlite`:

- 11 tests passed.
- Target delivery remains Node >=24, per `package.json`.

New WS/process tests in `test/ws-e2e.test.ts` cover:

1. **Command crash window:** `GLYPH_FAIL_AFTER_CMD_ID` kills the process after `db.apply` commits and before ack/snapshot. A `build` command is recovered after restart; replay returns the original rev with bridge fixed and wood consumed once; changed payload returns `ID_CONFLICT`. Redacted before/after snapshots are recorded in `post-command-crash-transcript.json`.
2. **Resource replay:** the same post-commit crash window around `give` conserves total wood after restart/replay.
3. **Harvest contention:** two sockets adjacent to the same tree send `harvest` without waiting; exactly one ack and one `TREE_EMPTY` are observed, total wood is 1, both clients converge to the same snapshot.
4. **Executable replay:** `docs/replay/ac1-two-player.json` is replayed over WS on a clean DB; every ack rev and snapshot matches the fixture and final rev is 14.
5. **Protocol rejections:** `BAD_VERSION`, `OUT_OF_RANGE`, `NO_WOOD`, `NOT_ADJACENT`, `BRIDGE_FIXED`, `INVALID_TOKEN`, and `ROOM_FULL` return explicit reasons and rejected world commands do not change rev.

## Runtime changes

- Added server-side env failpoint `GLYPH_FAIL_AFTER_CMD_ID=<cmd id>`, off by default. It is not a client-controlled field.
- Panel keeps pending commands on `INVALID_TOKEN` rejects, so a command is not lost merely because the client has not resumed yet.

## Backup / restore guidance

SQLite WAL means copying only `glyph.sqlite` while the server is running can miss committed WAL pages. For deterministic local backup:

1. Stop the server cleanly, then copy `glyph.sqlite`, `glyph.sqlite-wal`, and `glyph.sqlite-shm` together; or
2. Use SQLite backup tooling / `VACUUM INTO` from an external maintenance script while no writer is active.

This lab does not expose a public backup HTTP endpoint.
