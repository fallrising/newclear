# ASCII / glyph / browser / terminal MMO RPG 研究整理

本文件整理目前已知案例，用於支撐 `ascii-mmo-seed` 的 scope。以下內容分為「來源明確」與「推測」；若之後補 web/X/GitHub 實證，應把 URL、截圖日期與可重現搜尋詞補進本文件。

## 方向摘要

目前看不到一個統一的「ASCII MMO RPG revival」大潮，但有三條活躍譜系值得參考：

1. **Browser ASCII persistent world**：Asciilands、Captainwaffler ASCII Realms。
2. **3D / shader / glyph render MMORPG**：Ithoro ASCII Realms、Ansenjeo、Asciicker。
3. **MUD revival + browser client / text MMORPG**：Rogue MUD、Nullspire 等。

對本 repo 最合適的落點不是完整 MMO，而是 local-only browser glyph / ASCII MMO RPG seed：小地圖、少量玩家、server-authoritative、SQLite 持久化、採集／戰鬥／craft／聊天。

## Top 10 cases

| # | 案例 | 類型 | 來源明確 | 推測／待證 | 是否開源 | 技術棧／平台 | 對本 seed 的參考價值 |
|---|---|---|---|---|---|---|---|
| 1 | Asciilands | browser persistent ASCII sandbox MMO | 作者 Qaz；以 Asciicker ASCII renderer 為基底；HTML5；玩法含採集、鍛造、建造、組隊、城鎮、交易 | server 架構未公開；本體 repo 未確認 | 遊戲本體未見公開；Asciicker renderer MIT | HTML5 + Asciicker renderer；server private | 最接近 browser ASCII persistent world；可參考互動密度、採集／建造／交易等 loop，但不要照抄範圍 |
| 2 | ASCII Realms / Ithoro | fantasy ASCII MMORPG | Ithoro, LLC；browser beta + Windows/macOS/Linux launcher；Steam/App Store/Google Play 頁面；即時戰鬥、坐騎、採集、鍛造、符文、PvE/PvP | 引擎與 server 未公開；不可斷言 Unity/Godot | 未見公開 server/engine | 專用 server；字元格 shader / 3D pose to text/glyph look | 代表商業化 glyph MMORPG 的上限；本 seed 只借鑑系統方向，不追 3D/shader 表現 |
| 3 | ASCII Realms / Captainwaffler | browser terminal-like fantasy MMO | browser playable；terminal-like ASCII 大陸；無下載，可能低門檻進入 | 帳號／server 實作細節待證 | 未見公開 | HTML5 + server 推測 | 最接近低門檻 browser terminal MMO；可參考無下載進入、terminal 觀感與地圖閱讀性 |
| 4 | Ansenjeo 未命名 ASCII MMORPG / ARPG | ASCII MMORPG / ARPG 開發片段 | X 上開發片段顯示 PvP、屬性技能、翻滾、武器材料／符文、程序生成 + 手擺據點 | 是否完整 playable MMO 未確認；技術可能是 3D/2D scene to glyph render，但屬推測 | 未見公開 | 未公開；可能自製 renderer 或 engine pipeline | 展示高密度彩色 glyph ARPG 的吸引力；本 seed 可借鑑技能／材料想像，但不追動作 ARPG |
| 5 | ascii-royale | terminal battle royale | GitHub `chad/ascii-royale`；Rust、iroh/QUIC、postcard serialization、100ms tick、terminal/SSH/ttyd browser bridge；16 人、程序島、storm、bots | 非 RPG；persistent progression 不明 | 開源 GitHub | Rust + iroh/QUIC + terminal/SSH/ttyd | 非 RPG 但多人同步、terminal multiplayer 與 tick 設計值得研究；本 seed 可先不採 QUIC |
| 6 | Slime & Steel | browser small MMORPG | Node.js、TypeScript、Express、Socket.IO、better-sqlite3、Phaser 3、shared rules、esbuild；small MMORPG | 非 ASCII；具體運營規模待證 | 視 repo/license 再確認 | Browser + Phaser + Node/TS + SQLite | 工程路線接近小型 browser MMO；尤其 shared rules、SQLite、Socket.IO/WS 可參考 |
| 7 | Nullspire | text-based cyberpunk MMORPG | HTML5 + Electron；職業、crafting、player economy、coop PvE、duel PvP、organization zone control | server 未公開；是否 tile map 非核心 | 未見公開 server | HTML5 + Electron + private server | 系統設計可參考：player economy、organization、coop/PvP；本 seed 只取最小 crafting/combat |
| 8 | Rogue / Rogue MUD | modern MUD / high fantasy RP MUD | 自製 MUD engine；telnet compatible；browser client；RP/social systems | 具體 engine/source 待證 | 未見公開 | Telnet + browser client + custom MUD engine | MUD revival 方向證明純文字社交/RP 仍可行；可參考聊天、角色身份、世界文字描述 |
| 9 | Crypt | browser ASCII roguelike | NetHack/Brogue 式 ASCII；角色／職業、dungeon floors、boss、其他玩家屍體／裝備痕跡、leaderboard | 多人屬 asynchronous traces，不是即時 MMO | 待確認 | Browser ASCII roguelike | 可借鑑低成本 asynchronous multiplayer traces；如果即時多人範圍爆炸，可用 ghost/corpse/leaderboard 降級 |
| 10 | Asciicker | 3D ASCII action RPG renderer/prototype | GitHub `msokalski/asciicker`；C++、SDL2、OpenGL、WASM、terminal mode；MIT；Asciilands renderer 基底 | 作為 renderer/prototype，不是完整 MMO | 開源 MIT | C++ + SDL2 + OpenGL + WASM + terminal | 若未來探索 3D-to-ASCII 很重要；本 seed 首版不採，避免 renderer 複雜度吞掉 gameplay |

## 對 ascii-mmo-seed 的設計結論

### 應該採用

- Browser-first、低門檻、不下載。
- Glyph/ASCII tile grid，而非 asset-heavy pixel art。
- 小型 server-authoritative persistent room。
- SQLite 持久化與重啟恢復。
- 簡單 RPG loop：採集、打怪、掉落、craft、聊天。
- 全量 snapshot 協定，直到世界變大再考慮 delta。

### 應該暫緩

- 3D-to-ASCII renderer。
- 大世界、分片、公網運營與 anti-cheat。
- PvP、複雜 economy、公會／地盤控制。
- procedural continent、mounts、runes、heavy ARPG combat。
- 跨平台 launcher、Steam/mobile app。

### 與既有 labs 的關係

- `labs/glyph-commons/`：最重要的工程參考。可借鑑 server authoritative state、command ids、token resume、crash/recovery tests、SQLite transaction 與 browser evidence；不可移動 usable tag。
- `labs/openmmo-lab/`：傳統 MMO 技術基準，但不是 ASCII；不移植其外部程式／素材。
- `labs/zircon-godot/`：server-authoritative RPG 工程學習參考，但不是 ASCII。

## 後續補證建議

若下一輪允許外部搜尋，應補：

1. 每個案例的 canonical URL、GitHub repo、Steam/store URL 或 X thread URL。
2. license 與 source availability 截圖／日期。
3. playable 狀態：能否現在進入、是否需帳號、是否多人同屏。
4. 技術聲明原文，避免把推測寫成事實。
5. 對本 seed 的可落地 feature 清單與明確不採 feature 清單。
