# 來源、借鑑與重用邊界

查核日：2026-12-29（Asia/Singapore）。本 lab 的程式、場景文案、SVG 與 CSS 為本次獨立實作，未複製以下專案的程式、圖片、字型或其他資產。它們均為 `reference-only`，不是 runtime dependency。

## 展示與架構參考

| 來源 | 固定 commit | 本次借鑑 | 查閱授權 |
| --- | --- | --- | --- |
| [kikkupico/kubernetes3d](https://github.com/kikkupico/kubernetes3d/tree/09858c14a915bd906b3dff222d50efbb9971329d) | `09858c14a915bd906b3dff222d50efbb9971329d` | 情境、可點選元件、故障干預、狀態驅動畫面 | [MIT，© 2026 Ram](https://github.com/kikkupico/kubernetes3d/blob/09858c14a915bd906b3dff222d50efbb9971329d/LICENSE) |
| [kikkupico/ambientcss](https://github.com/kikkupico/ambientcss/tree/bb39e227c9a9ec3b2f0f1ab4d8c4b93d9acdc0f9) | `bb39e227c9a9ec3b2f0f1ab4d8c4b93d9acdc0f9` | 光線、面板深度與材質的一致性 | [MIT，© 2026 Ramakrishnan Veeraragavan](https://github.com/kikkupico/ambientcss/blob/bb39e227c9a9ec3b2f0f1ab4d8c4b93d9acdc0f9/LICENSE) |
| [ngrok/webernetes](https://github.com/ngrok/webernetes/tree/f26cc8ac2c751ad71b4d9c9cea8d787239e344dd) | `f26cc8ac2c751ad71b4d9c9cea8d787239e344dd` | 瀏覽器狀態模型與視圖分離 | [Apache-2.0](https://github.com/ngrok/webernetes/blob/f26cc8ac2c751ad71b4d9c9cea8d787239e344dd/LICENSE) 及 [NOTICE](https://github.com/ngrok/webernetes/blob/f26cc8ac2c751ad71b4d9c9cea8d787239e344dd/NOTICE) |

上述 SHA 是查核的 repository 版本，不是已證實的線上部署版本。Kubernetes3D 使用自己的 webernetes fork；此處沒有把 ngrok upstream 當成其精確 runtime。未逐一核實所有第三方媒體，因本次不引入它們。

若後續複製程式或素材，須記錄來源路徑、版本、修改與授權，保留所需 copyright／LICENSE／NOTICE；來源網址不能代替授權通知。

## 模型語義的官方依據

### Kafka

- [Topic configs — min.insync.replicas](https://kafka.apache.org/42/configuration/topic-configs/#min.insync.replicas)：ISR 寫入下限。
- [Producer configs — acks](https://kafka.apache.org/42/configuration/producer-configs/#acks)：`all` 涉及完整當前 ISR，不是固定兩個 ACK。
- [Eligible Leader Replicas](https://kafka.apache.org/42/operations/eligible-leader-replicas/)：現代選主條件不能無條件簡化成只看 ISR。本模型關閉 ELR 並固定 leader。
- [KafkaConsumer API](https://kafka.apache.org/42/javadoc/org/apache/kafka/clients/consumer/KafkaConsumer.html)：position／committed offset 與外部處理後提交前故障。

成功 produce 的複製壓縮為單步，只示範追加前拒絕；未模擬非同步複製、追加後 timeout 或不確定結果。

### Redis

- [Cache-aside](https://redis.io/docs/latest/develop/use-cases/cache-aside/)：應用負責 miss 回源、回填及更新時的失效策略。
- [EXPIRE](https://redis.io/docs/latest/commands/expire/)：一般讀取不刷新到期時間，及主動／被動過期。
- [TTL](https://redis.io/docs/latest/commands/ttl/)：剩餘秒數及不存在／無到期時間的語義。

明確 action 推進邏輯時間；到期表示讀取不命中，沒有聲稱真 Redis 在精確時刻釋放實體記憶體。

### MySQL

- [autocommit、COMMIT 與 ROLLBACK](https://dev.mysql.com/doc/refman/8.4/en/innodb-autocommit-commit-rollback.html)：保存／取消修改及釋鎖。
- [Locks set by SQL statements](https://dev.mysql.com/doc/refman/8.4/en/innodb-locks-set.html)：唯一索引唯一等值條件與記錄鎖。
- [Consistent nonlocking reads](https://dev.mysql.com/doc/refman/8.4/en/innodb-consistent-read.html)：READ COMMITTED 普通讀。
- [Locking reads](https://dev.mysql.com/doc/refman/8.4/en/innodb-locking-reads.html)：鎖定、等待與更新背景。

釋鎖與唯一等待者恢復 UPDATE 合併為單步；並發交錯由使用者操作，不是 InnoDB 實作或 SQL 執行器。

## 測試工具

Playwright Core `1.62.1` 是開發依賴，固定於 package-lock；靜態頁面不載入它。實際 Chromium 版本記入 browser report。沒有引入音樂、影片或外部 UI 資產。
