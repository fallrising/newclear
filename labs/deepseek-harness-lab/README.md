# DeepSeek Harness lab

固定 [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness)
**0.4.0-rc.1** 的離線原碼實驗。先看 [SUCCESS](SUCCESS.md) 的驗收狀態；本輪範圍見
[SDD](SDD.md)。文檔檔位未分級。

## 跑一次

需要 **Node24.22.3** 與 Make；不需 npm/pnpm、DSH 安裝或模型帳號。

```sh
cd labs/deepseek-harness-lab
make run    # stdout JSON：上游機制與合成輸入的觀察結果
make check  # 來源、功能與可重現性驗證
```

也可直接 `node run.mjs`；實際測試入口與來源驗證見 Makefile 與
[upstream.lock.json](upstream.lock.json)。runtime 不下載依賴、不連網、不讀個人 DSH_HOME。
filesystem 情境只用新建 temporary directory，完成後清除。

## 實際試什麼

| 真上游模組 | 實驗問題 |
| --- | --- |
| `packages/core/agent/src/consumed-work.ts` | 事件如何區分已消耗、認領後中斷與未執行就取消的輸入？整段與增量 replay 是否一致？ |
| `packages/jobs/jobs-local/src/ring.ts` | 輸出超過保留上限時，UTF-8 文字、絕對 byte offsets、loss 與 resume 如何表達？ |
| `packages/storage/storage-json/src/atomic.ts` | 真 temporary file、fsync 與 rename 寫入後，正常重開／替換／失敗清理是否得到完整檔案？ |

這些是未修改的上游原碼；runner 在 import 前核對所有來源 bytes。fixture 提供合成 log、
output 與 JSON，不重寫算法。[MIT notice](vendor/deepseek-harness/LICENSE) 隨原碼保留。
[架構與固定來源](docs/upstream.md)；[實驗證據](docs/evidence/README.md)。

## 與完整 dsh 的關係

dsh 是基於 Cordis 的 agent harness：model adapter、tools、session、agent loop 都由插件組合。
本 lab 研究三個底層機制，**沒有啟動完整 plugin runtime 或 agent loop**。
合成 events 不等於完整 Session schema 驗證，OutputRing 是記憶體結構；
atomic writer 的正常重開不等於斷電／跨機恢復或完整 Session persistence 驗收。
`readFrom` 回傳完整重疊 chunks，chunk 起點可能早於指定 offset；不是從該 byte 精確切片。

沒有 CLI／Web／Desktop、真模型、外部工具、sandbox 隔離或任務成功率驗證，
也不從局部 tests 推論上游 production readiness。

## 完整 dsh 的入口（本輪未執行）

固定版本的 [README](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/README.md)
與 [開發手冊](https://github.com/deepseek-ai/deepseek-harness/blob/a27af8b2726eccfcbdbffc1c79b5100248bb81bc/docs/development.md)
說明完整 build。該 pin 的 root package 使用 pnpm11.28.5，Node engine 為
`^24.22.3 || >=26.13.1`；不能沿用舊版依賴假設。

後續完整試跑應另開固定 checkout、isolated DSH_HOME 與明確 profile／patch，
先驗 synthetic adapter 及正常 session resume，再決定是否接真模型。
本輪沒有執行 `npx` 最新版、全域安裝、插件安裝、發布或部署。
