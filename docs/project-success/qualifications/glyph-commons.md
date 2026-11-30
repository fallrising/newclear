# glyph-commons 可用版本資格

RESULT: PASS
Project: labs/glyph-commons
Tag: usable/glyph-commons/v0.1.0
Source: 7ae6b2a1b486e6b2002840fa302f320da83a2c6b
Startup: loopback Node.js LTS WebSocket/HTTP service and two browser panels — passed
Core: authoritative first-level shared ferry world, recovery/idempotency, replay fixture and panel evidence — passed
Checks: Node 24 LTS npm ci, build, unit/WS e2e tests, project-success contracts — passed

範圍：`labs/glyph-commons` 的本機 loopback 實驗服務；Node.js/TypeScript/`ws`/SQLite 權威狀態；兩個樸素瀏覽器面板；AC-1 採木／交付／修橋／點燈、AC-2 恢復與 idempotency、AC-3 封包與 replay 證據通過。

非範圍：不是 public service；未改 A 入口；不宣稱多人 3D 已交付；不接 LLM；不提供 production HA、部署或正式備份 API。

2026-11-30 實跑證據：

- [Node 24 LTS qualification](../../../labs/glyph-commons/docs/evidence/node24-lts.json)
- [AC-1 browser screenshots](../../../labs/glyph-commons/docs/screenshots/01-joined-panel-a.png)
- [AC-2 WebSocket transcript](../../../labs/glyph-commons/docs/evidence/ac2-ws-transcript.json)
- [Post-command crash transcript](../../../labs/glyph-commons/docs/evidence/post-command-crash-transcript.json)
- [Recovery proof follow-up](../../../labs/glyph-commons/docs/evidence/recovery-proof.md)
- [Executable replay fixture](../../../labs/glyph-commons/docs/replay/ac1-two-player.json)

本資格只標記上述 local-only lab 能力。必要 PR CI／合併後建立 annotated tag，並以遠端 Git tag object 與 peeled commit 回讀結果為準。
