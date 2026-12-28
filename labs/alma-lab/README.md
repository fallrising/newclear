# Alma lab

固定 [yetone/alma](https://github.com/yetone/alma) **0.4.3155** 的可重跑離線實驗。
先看 [SUCCESS](SUCCESS.md) 的驗收狀態；本輪範圍見 [SDD](SDD.md)。文檔檔位未分級。

## 跑一次

需要 **Node 24 LTS** 與 Make；不需 npm/pnpm、模型帳號或 Alma 安裝。

```sh
cd labs/alma-lab
make run    # stdout JSON：12 個情境的真上游結果
make check  # 來源一致性、污染拒跑、情境重跑與時鐘復原
```

也可直接 `node run.mjs`、`node --test tests/lab.test.mjs`。
只有這些模組被納入，不必先 clone 大型 App；來源 pin、hash、Git blob ID 在
[upstream.lock.json](upstream.lock.json)，MIT notice 在 [vendor/alma/LICENSE](vendor/alma/LICENSE)。
更新來源時必須重新核對上游，不會自動跟隨 main。

## 實驗內容

| 真上游模組 | 實際觀察 |
| --- | --- |
| `electron/headless/cli.ts` | 預設 serve／23001、argv 覆蓋合成 env、data-dir、錯誤與 help |
| `electron/tools/emptySubagentResult.ts` | 步數將盡的提醒、最後一步禁用工具並保留 final report、空回覆明示 INCOMPLETE |
| `shared/lib/threadStateLedger.ts` | 舊 snapshot 保留新串流、權威新 snapshot 可移除舊分支、cache 只更新 metadata、optimistic 去重、tombstone、路由 fence 與 vanish guard |

[架構／來源筆記](docs/upstream.md)；[實驗證據](docs/evidence/README.md)。

這三個原始模組保持原樣，runner 先核對所有 bytes 再載入；Node 直接移除 TypeScript 型別。
訊息、argv、env 與時鐘是合成 fixture；沒有重寫 Alma 的合併演算法。

## 適用範圍

這是 Alma 的 **harness／session 行為 lab**。沒有啟動 server、GUI、SQLite、WebSocket、
relay、browser、外部 agent CLI 或模型，也不讀真 Alma 資料／HOME／認證。
`cli.ts` 同時包含 API command helpers，但本 lab 只呼叫純 parser，沒有呼叫這些 helpers。
純函式實驗不等於 OS 沙箱，Node type stripping 不等於完整 typecheck。

`threadStateLedger` 是 UI 記憶體狀態；通過不代表持久化或換機恢復。
step budget 是步數與收尾提醒，不是 token／金額硬限，亦未證明模型一定遵從。

## 完整 Alma 的入口（本輪未執行）

Alma 上游包含 Go＋Mygo desktop、Node headless server、Go server port、Swift／Kotlin mobile；
不是只有一個 Electron UI。完整 build 的依賴與步驟見固定版本的
[README](https://github.com/yetone/alma/blob/33f2be8e8e49b757c16cc49e7852f2dab109e00c/README.md)
與 [headless 手冊](https://github.com/yetone/alma/blob/33f2be8e8e49b757c16cc49e7852f2dab109e00c/electron/headless/README.server.md)。

後續完整試跑應另用固定 checkout、新 data-dir、`ALMA_AUTO_UPDATE=0`、
`ALMA_TOOL_APPROVAL=deny` 與 loopback port，先驗 synthetic provider，再決定是否接真模型。
本 lab 沒有安裝／部署完整 Alma，也沒有把 upstream Compose 當作任務沙箱。
