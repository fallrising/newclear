# DeepSeek Harness 固定版本研究

查核：2026-12-28 UTC。上游 master commit
[`a27af8b2726eccfcbdbffc1c79b5100248bb81bc`](https://github.com/deepseek-ai/deepseek-harness/tree/a27af8b2726eccfcbdbffc1c79b5100248bb81bc)，
root version0.4.0-rc.1。這是 developer preview，不能把舊 research pin 的 API 當成當前介面。

## 架構

Cordis 將 services、typed events 與可撤銷 effects 放入 plugin context。
model adapter、tool registry、session log 與 agent loop 本身都是插件，沒有必須直接修改的特權核心。
profile 以固定次序疊加 bundles、profile patch 與使用者 patch；它是實際啟動的組合，不只是模型名稱。

| 元件／概念 | 職責 | 本 lab 的範圍 |
| --- | --- | --- |
| Session events | 追加後保存的 durable facts，作為模型 context 的來源 | 只把合成 event sequence 交給 consumed-work fold，不啟動真 session provider |
| Agent events | agent 運行中的 inbox／step／request／continuation extension points | 不啟動 agent、模型或 tool execution |
| jobs-local output ring | 輸出 retention、絕對 offsets 與可重讀片段 | 真原碼、合成字串；ring 不跨程序持久保存 |
| storage-json atomic writer | 同目錄 temporary file、sync、rename、POSIX directory sync | 真 filesystem I/O；只驗正常 reopen 及受控失敗 |
| fs／subprocess／sandbox seams | 執行世界、檔案與程序隔離的可替換 provider | 不以本 lab 或 plugin config 宣稱 OS 隔離 |

一個 step 是一次 model request 加其工具；turn 包含零到多個 steps。
durable Session log 與 live stream 不同，程序在 settlement 前硬退出時可能沒有完整 durable attempt。
因此 work fold、檔案 atomic replace 與完整 agent restart 必須分別驗證。

## build 與操作邊界

上游 root package 使用 pnpm11.28.5，Node engine `^24.22.3 || >=26.13.1`。
完整 source 入口是 `pnpm install`、`pnpm run build`、`pnpm dsh web`；Web 預設 loopback3080，
可用 `--no-open` 不自動開 browser。完整 build 包含 native system、Host/Client 與 metadata 產生，
不能把三個 module 的可執行性當成整個 monorepo build 通過。

本輪直接以 Node24.22.3 對固定 modules 做 type stripping，不跑完整 typecheck、Cordis 或 native addon。
type-only workspace imports 不會在 runtime 載入；不需要為此偽造 workspace package。

上游 [SAFETY](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/SAFETY.md)
明說 developer preview、未經安全審計，不能以它作不可信工作負載唯一的隔離控制。
本 lab 不執行模型生成程式或第三方插件，不進行安全漏洞或密碼學研究。

## 固定來源

- [README](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/README.md)：定位、developer preview 與 source 啟動。
- [package.json](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/package.json)：版本、Node／pnpm 與 build scripts。
- [architecture](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/architecture.md)：plugins、profiles、events、turn flow 與 persistence 邊界。
- [development](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/development.md)：build、launch、DSH_HOME、真 API 與 keyless tests 的區別。
- [consumed-work](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/packages/core/agent/src/consumed-work.ts)：批次／增量的 work accounting。
- [ring](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/packages/jobs/jobs-local/src/ring.ts)：bounded output 與 offset 語義。
- [atomic](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/packages/storage/storage-json/src/atomic.ts)：檔案寫入、替換與 directory sync。
- [LICENSE](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/LICENSE)：MIT，Copyright2026DeepSeek。完整產品另有第三方 notices；本 lab 未收錄那些依賴。

lock 記錄完整 commit、逐檔 SHA-256 與 Git blob ID；本地 bytes 與 GitHub 固定 ref 內容核對。
hash 固定內容，不是簽章或安全性證明。
