# Teardown Learning Lab

把 teardown 的「可操作拆解、同一模型驅動畫面與解說」轉成可驗證的學習實驗。首個提案是**一般 queue 的 ACK gap 與冪等處理**：先預測點數結果，再選擇崩潰時點，依事件證據解釋原因，最後換情境檢查能否遷移理解。

**目前只有技術方案，runtime 尚未實作；主線 incomplete，usable tag 為 none，未部署。** [SUCCESS.md](SUCCESS.md) 是驗收入口。文件驗收通過不代表模型已執行，也不代表學習效果已證實。本次任務是 [issue #1374](https://github.com/fallrising/newclear/issues/1374)，範圍記於[任務板](docs/tasks/BOARD.md)。

## 從哪裡讀

| 文件 | 回答的問題 |
| --- | --- |
| [SDD.md](SDD.md) | 模型、事件、交易、回放、介面與教學活動如何接起來？ |
| [SUCCESS.md](SUCCESS.md) | 哪些文件可以本次驗收，哪些 runtime／真人條件仍未驗？ |
| [來源檢視](docs/source-review.md) | teardown 哪些方法值得借鑑，哪些數值只是近似或設計設定？ |
| [驗證計畫](docs/validation-plan.md) | 如何逐層驗證，五個固定案例應得到什麼結果？ |
| [文件索引](docs/README.md) | 如何找到任務、來源與接手入口？ |

## 首個 MVP 提案

初始點數 `0`，唯一訊息 `M1` 的業務效果為 `+10`。業務資料庫與 queue 是兩個提交邊界；ACK 不等於業務 commit。以下是**規格預期值，尚未實跑**：

| 情境 | 最終點數 | 要看見的因果 |
| --- | ---: | --- |
| 正常提交，再 ACK | 10 | 業務效果一次，訊息完成 |
| 業務 commit 前崩潰，租約到期後重送 | 10 | 未提交修改消失，重送才產生效果 |
| commit 後、ACK 前崩潰，沒有去重 | 20 | 效果已持久化，重送再次生效 |
| commit 後、ACK 前崩潰，去重紀錄與效果同交易 | 10 | 重送可見處理紀錄，不再增加點數 |
| 錯誤地先持久化去重紀錄，再做效果；中間崩潰 | 0 | 重送被當成已處理，實際效果遺失 |

這是自訂的 lease-based queue 教學模型，並非某個產品的相容實作。尤其不可把這裡的 ACK 當成 Kafka consumer offset commit。模型的固定條件、無效操作與事件次序見 [SDD](SDD.md)。

## 與既有 lab 的分工

[Middleware Observatory](../middleware-observatory/README.md) 已有純 `initialState`／`transition`／`view`、事件播放器、回退／分支及 Kafka `offset-replay`。本 lab 借用其模型隔離與可觀察因果的契約方向，新增「來源可信度標籤、預測—干預—解釋—遷移」的學習驗證設計。

實作前必須評估現有 adapter／engine 對參數化 action、attempt token、版本化重播與保留分支歷史的相容性。目前沒有已抽出的共享套件可直接依賴；本次不抽庫、不重做 Kafka UI，也不修改既有 observatory。[Handwired Learning](../handwired-learning/README.md) 則提供另一個重要邊界：數值驗證與真人理解是不同驗收，非法結果不能用截斷掩蓋。

## 技術與啟動狀態

提案採原生 ES modules、純 JSON 狀態與 2D SVG；Canvas 只在實作量測證明必要時採用。動畫節奏不推進模型時間，解說由狀態及事件產生，不需要持續呼叫 LLM。首版只使用合成資料，無帳號、追蹤或遠端服務。

**本目錄沒有應用程式、套件 manifest、啟動命令或產品測試命令。** 不可將其他 lab 的 `npm start` 或測試通過當成本項目證據。實作啟動條件、待鎖定的 runtime／依賴及分層驗證見[驗證計畫](docs/validation-plan.md)。本次僅可做根契約要求的文件、導航與索引檢查，由整合者記錄真實結果。

後續機械 3D 候選（slider-crank、Jansen linkage）需要另立問題、幾何可解性、數值允差及參考值；不在首個 MVP 或本次交付中。

## 來源與授權

方法參考 [elvarofficial/teardown](https://github.com/elvarofficial/teardown/tree/a91262ac1109051e014662d42ecb0b7bc1f113b1)，固定版本 `a91262ac1109051e014662d42ecb0b7bc1f113b1`，查閱日 `2027-01-01`。上游為 MIT；本次只作來源分析與獨立設計，沒有 vendor、安裝或複製其 runtime／素材。未來若採用上游程式或素材，須逐項確認來源並保留授權與歸屬。完整界線見[來源檢視](docs/source-review.md)。
