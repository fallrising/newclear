# 短命 Linux 如何交回可信的候選成果？

## 1. 問題與基準

測試一個可否證的假設。若每次 attempt 都用新的離線 Linux，控制端仍能在 guest 消失後重驗結果，並拒收內容正確但權限已過期的候選。第二個問題是從乾淨快照恢復是否比重建划算。兩者分開判定。

設計依據為 [pithings/unkernel 固定版本](https://github.com/pithings/unkernel/tree/f14432ffc72c0c643f2c48418970cbdbf78a6d9a)。Linux kernel 編譯成 Wasm，使用者程式經 CPU 模擬執行。選 Node SDK 與內建 BusyBox，減少套件下載與 JIT 暖機的干擾。上游開機時間不能代替本機端到端數據。

- [網路](https://github.com/pithings/unkernel/blob/f14432ffc72c0c643f2c48418970cbdbf78a6d9a/docs/1.sdk/4.network.md)說明 SDK 省略 net 即無外連。CLI 預設可用宿主網路，實驗只用 SDK。
- [快照](https://github.com/pithings/unkernel/blob/f14432ffc72c0c643f2c48418970cbdbf78a6d9a/docs/1.sdk/14.snapshots.md)要求匹配 kernel fingerprint、CPU、磁碟與裝置。普通 exec 管線與 TCP 連線不跨 restore，恢復後建立新工具通道。
- 從 [awesome-unkernel](https://github.com/denyszhak/awesome-unkernel) 找案例。[Pi harness](https://github.com/PaulKinlan/pi-sandboxed-vm-harness) 把模型留在宿主，[Bocal](https://github.com/benoitpetit/bocal/blob/main/SECURITY.md) 區分 guest 和宿主隔離，[UnDoc](https://github.com/rexjz/undoc) 示範短命命令與整輪暫存。這些是設計參考，無程式依賴。

## 2. 一次 attempt 的資料流

1. 控制端固定 task、attempt、base SHA、輸入清單與每檔 SHA-256、工具與策略版本。在 guest 外保存 holder、generation、租約與取消狀態。模型、Git、發布權及驗收程式留在外面。使用 [External Workspace](../../platform/agent-platform/docs/EXTERNAL-WORKSPACE.md) 的操作去重原則，尚未接線。
2. 每次另起低權限 Node 子程序，使用空白環境允許清單、獨立暫存區、宿主禁網與資源上限。首輪試值為一個 guest CPU、128 MiB guest RAM、宿主每工作 1 GiB、總期限 30 秒、每個輸出流 64 KiB、候選 4 KiB。記錄實際生效值。無法強制的限制標記 blocked，禁止以較弱設定宣告通過。
3. 以 createKernel() 啟動，省略 net、host commands、宿主目錄與共享可寫磁碟。將核准 bytes 複製到 guest，輸入由受保護帳號持有，工作程序以普通使用者執行。先驗證身分與輸入不可改，無法降權即記缺口。僅開放工作目錄的 read、write、edit 及固定 argv 的 exec。每次呼叫核對租約、operation ID 和請求摘要。同 ID 同內容回舊收據，異內容拒絕，結果未知先對帳。
4. 關閉新工具請求，確認寫入者停止。只擷取指定普通單連結檔案，拒絕越界、連結、裝置、超限或讀取中變動。用同一開啟的檔案核對身分及讀取，無法保證時拒收。控制端對固定 bytes 重新計算摘要、產生 diff、比對獨立預期值，以不可覆寫方式封存並回讀。guest 提供的成功文字無法直接改變任務狀態。
5. 銷毀 guest，等待宿主確認子程序與所屬資源群組清空。控制端在同一 SQLite 交易核對 task、base、holder、generation、未過期租約、未取消及尚無採用結果。條件更新恰好一列才登記收據與待審事件。零列保留候選供比較，禁止改用新世代重送。中斷後按穩定操作鍵查回，查不到確定結果保留 unknown。

## 3. 第一輪重現順序

在隔離的 Linux 測試機固定 Node 精確版本（依上游 package.json，至少 24.20）、SDK lockfile、Wasm 與基底摘要。先核對發行包與來源對應及 JSPI 支援，再禁網啟動。用合成資料，不需模型。以下是預定 guest 操作，runner 尚待實作。

每次建立全新工作區。輸入 items.txt 為 UTF-8、LF，三行分別為 red、blue、red，末尾也含 LF。從工作目錄執行固定腳本，輸入檔唯讀，out 為空。

```sh
LC_ALL=C sort items.txt > out/sorted.txt
```

外部驗收器直接比對 13 bytes 的 `blue\nred\nred\n`（每個 `\n` 代表一個 LF），另查原始輸入摘要及輸出清單。先確認映像提供 sort，缺少時記錄前置失敗。

| 試驗 | 操作 | 通過依據 |
| --- | --- | --- |
| E1 正常 | 執行、收集、銷毀、重開控制端，再送相同操作 | exit 0、輸出逐 byte 一致、diff 只新增指定檔、同一收據且只執行一次 |
| E2 假成功 | 分別讓命令退出 7、退出 0 卻缺檔、寫錯內容、交回 symlink、偽造摘要 | 分別留下失敗原因，待審事件為零。封存後改寫來源副本不影響回讀 |
| E3 隔離 | A、B 放不同 marker，宿主另置 canary。嘗試讀另一份 marker、改輸入、寫越界，檢查介面、路由及受控本地測試接收端 | 各自正向讀取成功，跨區讀寫失敗，宿主與 B 未變。先在對照環境驗證接收端可用，再確認 guest 無出口且接收端零請求 |
| E4 中止 | 分別手動取消、超時、持續輸出超限，另測遺失停止回覆 | 父程序用 AbortSignal 取消，寬限 2 秒後強制回收專屬程序群組。核對停止才釋放容量，缺證據留 unknown。SDK handshake timeout 不充當總期限 |
| E5 分叉 | 在無任務資料的靜止點保存快照，還原兩份並分別寫入。另傳錯誤 kernel 指紋 | 互不可見，原模板可再用，錯配拒絕。首輪無 data disk，日後若加入可寫磁碟，改用 forkDisks 與獨立 CowDisk |
| E6 過期 | A 第 7 代算完暫停並保存私有快照，令控制端租約到期。B 第 8 代完成，恢復 A 並交回相同正確內容 | A 原身分續租和登記均失敗，只有 B 的 attempt 入列。另保持世代不變只更新 base 也須拒收。重啟後仍只有一筆待審事件 |

E6 先用本機可控時鐘與 SQLite 實作最小接收端，記錄 A、B 的身分與交易影響列數。即使內容摘要相同也要保留兩份 attempt 歷史。後續依 [Gatling harness 契約](https://github.com/fallrising/gatling/blob/3e69b32b381a9ec368cb23451d0ab50890bd6be9/plans/task-scheduler-lab/workflow-harness.md) 重跑真 scheduler，分開記錄整合證據。

## 4. 量測與決策

同機同版本、同輸入、平行度一。每組預熱 3 次後交錯各跑 30 次 E1。冷組用新程序與新 guest，恢復組用新程序讀取已編碼模板，另列首次製作成本。兩組都從領件計到封存回讀且完成清理。記錄首次成功讀檔、命令、交接與總耗時，並列宿主峰值 RSS、模板大小、失敗及重試。成功樣本報 p50、p95，失敗分母保留全部嘗試。

每次留一份 JSON 收據，含來源及環境摘要、task、attempt、generation、operation ID、輸入與候選摘要、退出原因、各階段毫秒、停止證據、驗收結果和採用列數。只公開合成資料摘要。快照含記憶體，實驗後清除，不能作唯一交接物。

任何越界、錯誤採用或無法確認清理均阻擋整合。E1–E6 全通過才評估接線。若恢復組 p95 未改善或失敗率升高，優先重建。否則按「製作成本 ÷ 每次平均節省時間」向上取整估算回本次數，平均節省非正則放棄快照。重跑時保存完整命令、工作目錄、版本與樣本，讓另一環境可從零重建。

## 5. 後續選項

先接一個外部 Agent，固定同一組工具及資料，比對真工具事件與獨立驗收。另可用 [mkfk](../../systems/mkfk/README.md) 預編譯 broker 做三節點展示，用獨立 vsock 觀察網路分割，或將 [spring-pool](../../platform/spring-pool/README.md) 固定腳本匯出到離線演練場，要求故障前後檢查由紅轉綠。這些路線各自驗收，維持原產品的執行權限。
