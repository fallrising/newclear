# 離線驗證證據

驗證時間：`2026-12-29T17:50:00Z`（Asia/Singapore：2026-12-30）。
環境：Linux、Python 3.12.16；使用標準函式庫，沒有安裝模型依賴或下載權重。
本輪工作引用：[issue 1365](https://github.com/fallrising/newclear/issues/1365)。

## 已執行

以下命令皆從 `labs/jev-chat-jarvis-lab` 執行。

| 命令 | 真實結果 |
| --- | --- |
| `make check` | exit 0；原始 `chat_context.py`／LICENSE／NOTICE 三檔完整性通過；20 tests，0.178s，OK |
| `make demo` | exit 0；SYNTHETIC 標記，六項 PASS；合成 provider 呼叫 1 次 |
| `python3 -B lab.py demo --json` | exit 0；`synthetic: true`、`backend: fixture-not-a-model`、`passed: true`；六 checks 全 true |
| 缺模型 `judge` CLI | 由 test 20 真正呼叫子程序；exit 2，`local_model_directory_required`，不回顯輸入內容 |

六項 demo checks：`approved_projection_only`、`target_and_readback`、`invalid_decision_zero_calls`、
`old_conversation_rejected`、`upstream_gap_preserved`、`upstream_quote_attached`。

## 測試覆蓋與實質界線

| 測試 | 證據 |
| --- | --- |
| 01–03 | 明確投影、完整草稿讀回、不洩漏事件紀錄；未知意圖、非法欄位／數字、未批准或錯誤目的地都是零呼叫。 |
| 04–06 | 新輸入／背景／會話／應用失效；舊投影不能轉綁；Thread/Event 模擬生成中改 revision，返回結果被拒收。 |
| 07–09 | 錯誤目標或過期結果不寫；部分寫入無法驗收；read 期間切換目標時零 writes，write 期間切換目標時 receipt 為 false。 |
| 10 | provider 任意例外正文不進 audit；空候選、過長或不合法候選回 review。 |
| 11–14 | 實際原始檔大小／SHA-256／Git blob 與篡改偵測；引用標記、disjoint frame 斷層與共同 8192 字元預算。 |
| 15 | CLI 的可讀與 JSON 兩模式實際啟動，不依賴模型套件。 |
| 16–18 | 路徑先於依賴檢查；缺依賴安全失敗；拒絕 bin-only、不完整 shards、非 plain layout、歧義 letter tokens、非有限 logits。 |
| 19 | **替身 runtime** 記錄所有 loader flags、最後可信 slot、token budget、MPS 不可用與非校準 metadata。不是執行真模型。 |
| 20 | 缺模型 CLI 實際失敗路徑及不回顯內容。 |

獨立 reviewer 在實作過程指出 malformed intent、巨大整數，以及 read/write 期間目標改變的缺陷；
已修正並納入上述測試。本頁記錄 worker 的實際結果；最終獨立審查結論由整合 PR 保存。

## 明確未執行

- 未準備或下載 Mapika 權重，未安裝 PyTorch／Transformers；真 CPU、MPS、模型記憶體與時間尚無實證。
- `judge` 的模型分布／語義品質未測；不沿用上游 README 的準確率或效能聲稱。
- 人工環境準備指令未在本輪執行，依賴清單未形成已驗證 lockfile。
- 未操作真聊天、macOS UI、雲端模型或付費服務。沒有發訊息、部署或 release。
- 根索引、workflow、遠端 CI、commit SHA 與 Draft PR 由 root 整合驗證；本 worker 沒有 commit／push。

## 來源基準與交接

Jev 原碼固定 `cbf6fe45aedbe78652c46fe87357ae4761dd9a79`，逐檔來源在
[manifest](../upstream/manifest.json)，沒有修改原始 bytes。
Mapika 模型準備參考 revision 為 `7614a6c7ea5a047aa7d7bcfb1a0015469381c3e3`；
輸出不聲稱本地模型目錄已經 hash 認證。

`SUCCESS.md` 的 `source_commit: 6a4934d261570ccf52f9047fc4be1837946752d5` 僅是治理／起始基準。
本輪新增程式的候選 commit、遠端驗證及 review 結果以 Draft PR 為準。
維持 `mainline: incomplete`、`usable_tag: none`，不得將此離線驗證讀成真模型或正式產品已完成。

## 2027-01-01 合併續作

使用者已明確要求合併本次 PR。原實作候選為 `d64c2509fb911247b4702c313bd34b9638254c86`；
本次保留最新 main 的其他元件，處理 CI 文件追加位置的衝突與交接文字，沒有修改 Lab 程式、測試或上游來源。
原始日期與數字保留為歷史實測；本次重新執行的命令、精確候選及遠端 CI 結果記錄於
[PR #1366](https://github.com/fallrising/newclear/pull/1366)。
AC-6 的交接證據已補齊；AC-5 真模型／CPU／MPS 仍待指定本地環境驗收，不能由合併或合成測試推論已通過。
