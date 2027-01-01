# NOCA computer-use lab

固定 [NVIDIA/NOCA](https://github.com/NVIDIA/NOCA/tree/3e901c089916543881f0ca2b10014e2e4ef0be1e)
的 Codex 整合研究與 **真 Lite CLI 的本機協定實驗**。文檔檔位未分級。
先讀 [SUCCESS](SUCCESS.md) 的實際驗收狀態與 [SDD](SDD.md) 的實驗邊界。

## 要回答的問題

1. NOCA 能替只有 shell 的 Codex 增加什麼？提供桌面、瀏覽器和目標終端機的操作通道。
2. 已有 computer use 的 Codex 還需要它嗎？主要看是否需要自建 target、隔離、多 VM 與持久操作紀錄。
3. 一定要再啟動一個模型 agent 嗎？不用；Lite 模式讓外部 agent 自己選擇每一步。
4. CLI 成功是否代表動作完成？不一定；Lite 的 HTTP error 可能仍包在 exit 0 的結果中。

概念、三條執行路徑與選型見 [技術分析](docs/architecture.md)。

## 執行入口

需要 Python **3.12**、Git、Make、**uv 0.13.9**；本輪不需要 Docker、VM 或模型帳號。
準備與實驗分開，完整命令及結果解讀見 [實驗手冊](docs/experiments.md)。

```sh
cd labs/noca-lab
make prepare  # 下載固定來源與 upstream uv.lock 的依賴；需要網路
make check    # 來源與實驗驗證
make run      # 真 noca-agent Lite 子程序 → 合成本機 HTTPS controller；stdout JSON
```

cache 與暫存證書不提交到 Git。來源固定於 [upstream.lock.json](upstream.lock.json)，
上游為 Apache-2.0，保留原始下載中的 LICENSE／NOTICE；lab 第一方程式沿用 repo 根 MIT。
實跑數字及命令記於 [evidence](docs/evidence/README.md)。

## 驗證的層級

真實被測的是上游的 CLI、Lite 路由檢查、HTTP client 與 SQLite session／request store。
controller 是作者編寫的合成替身，不執行傳入命令，不產生真桌面行為。
協定測試不能證明視覺定位、真 controller、Codex harness、模型規劃或 OS 隔離有效。

完整 Codex 路徑另需自行建置 image、OpenShell、target controller 和 Responses 模型端點，
見 [後續整合實驗](docs/experiments.md#後續完整-codex整合未執行)。
本輪沒有呼叫模型、部署服務、安裝系統憑證或建立 usable tag。
