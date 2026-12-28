# OpenShell lab

固定 [ai-openshell/openshell v0.1.14](https://github.com/ai-openshell/openshell/releases/tag/v0.1.14)
的**真 CLI 離線政策驗證**。先讀 [SUCCESS](SUCCESS.md) 的驗收狀態；範圍見 [SDD](SDD.md)。
文檔檔位未分級。

## 跑一次

需要 **Linux x86_64、Python3.12 與 Make**；不需 Rust、Docker、gateway 或模型帳號。

```sh
cd labs/openshell-lab
make prepare  # 只下載並核對固定官方 CLI，需網路
make run      # 真 openshell policy lint；stdout JSON
make check    # 固定來源、正負例、重跑與清理的回歸
```

`prepare` 與 `run` 分開；run 不會自動追 latest、下載或全域安裝。
來源／artifact／checksum 見 [upstream.lock.json](upstream.lock.json)。binary cache 不提交到 Git。
上游 Apache LICENSE 保留於 [vendor/openshell/LICENSE](vendor/openshell/LICENSE)；
[同版第三方 notices](https://github.com/ai-openshell/openshell/blob/7cccb5afd881b06427c0aa0f053f8e429befd348/THIRD-PARTY-NOTICES)
由上游提供。lab 的第一方腳本沿用 repo 根授權。

## 實際試什麼

- 最小 `version: 1` 與明確受限的 network policy 可被這版 validator 接受。
- 缺 version、未知欄位、root user/group、relative 或過廣 filesystem path、
  空 credential binding、衝突 endpoint 等錯誤會被拒絕，並有對應診斷。
- 同一政策以預設入口與指定不可達 gateway 各跑一次，核對輸出及退出碼一致。
- 執行前核對 executable；使用 fresh temporary HOME／XDG／工作區，不讀真設定或 provider keys。

fixture 是作者自建的合成 YAML，runner 呼叫真正官方 CLI，不重寫 policy validator。
[架構與來源](docs/upstream.md)；[實跑紀錄](docs/evidence/README.md)。

## 結果邊界

`policy lint` 驗的是該 CLI 版本的離線欄位及靜態規則。
它不檢查已附加 provider、image identity、external middleware、driver 或 sandbox 能否啟動。
最小 policy lint 成功也不表示那份政策適合真實工作負載。

本輪沒有啟動 gateway、supervisor、sandbox、prover、Docker 或 agent，
沒有驗 kernel isolation、真網路阻擋、credential 注入或模型流程。
不可達 gateway 負例不是 OS 層網路封鎖。

## 後續完整 runtime 的入口（本輪未執行）

完整 gateway／sandbox 另需符合上游 support matrix 的容器或虛擬化環境。
本 lab 不執行 README 的 installer；它會同時設定 CLI 與 local gateway。
後續整合應在 disposable Linux environment，對實際 allow／deny 請求、
程序與檔案存取、credential 目的地與清理分別留證據。
