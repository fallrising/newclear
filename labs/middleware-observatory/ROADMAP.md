# 擴充路線

目前只有 Kafka、Redis、MySQL 三個 adapter。以下均為**尚未實作的候選**，依新的因果機制與日常基礎設施用途排序，不以元件數量當完成度。

| 順序 | 中間件 | 第一個互動問題 | 故障／邊界問題 | 實作前須固定 |
| --- | --- | --- | --- | --- |
| 1 | RabbitMQ | 發送、投遞、ACK 與 unacked 生命週期 | Consumer 斷線重投、prefetch 與堆積 | Queue 類型、ack、重投／持久化範圍 |
| 2 | PostgreSQL | 兩個交易各自讀到哪個版本 | UPDATE 等待與 snapshot 差異 | 版本、隔離層級、單列／範圍、MVCC |
| 3 | NGINX／HAProxy | Request 如何選 upstream | 故障摘除、重試與不應重送的操作 | 版本、健康檢查、重試條件 |
| 4 | etcd | 寫入何時算已提交 | 少數節點隔離時哪些操作能完成 | Raft 範圍、讀一致性、term／log |
| 5 | OpenSearch | 文件寫入後何時能被搜尋 | Refresh、replica、shard 的不同責任 | 版本、固定 shard 數、可見性 |
| 6 | NATS JetStream | Stream、consumer、ack 的責任 | Ack timeout、redelivery、重複工作 | Consumer 類型、投遞語義、儲存範圍 |
| 7 | S3 相容物件儲存 | Object、version、multipart 生命週期 | 中途失敗、未完成 upload 的清理 | 指定實作／版本，避免混用供應商語義 |

這是題目提案；實作前須讀官方文件、固定版本與前提，再寫 SDD／AC。不同產品的同名概念不能直接套同一規則。

## 現有模型的加深方向

- Kafka：leader failover、rebalance、重試結果不確定；再比較 transactional producer 與外部副作用。
- Redis：將 miss 拆成開始讀取／完成回填，重現舊值延遲回填；後續再選 eviction 或 replication。
- MySQL：兩列的鎖順序與 deadlock；另開隔離層級情境，不混進現有單列模型。

每個新情境都要回答：**誰做什麼、改了哪些狀態、為何成功或等待、下一步如何驗證。** 只有粒子效果不算新的教學能力。

## 真系統觀測的後續階段

先把可重播模型做準確，再提出真服務 lab。可將真服務的 sanitized events 投影到同一 view／event 契約，對照模型預測與實際觀測。

真服務需要獨立的部署範圍、版本、啟停／清理、資源與連線權限、整合測試及授權。這次沒有建立服務，也沒有把瀏覽器通過寫成真 Kafka／Redis／MySQL 通過。
