# 獨立審查

日期：2027-01-01。獨立 reviewer（未參與實作）結論：**ACCEPT，無阻擋問題**。

## 審查範圍

README、SDD、SUCCESS、AGENTS、技術分析、實驗手冊、Makefile、
`scripts/lab.py`、`scripts/cli_bootstrap.py` 與 `upstream.lock.json`。
核對 pinned upstream、真 CLI subprocess、TLS、session、SQLite 與合成 controller 邊界。

## 已處理的問題

- stop 是終態，不能 resume；手冊改為 pause → resume，另驗 stop 不可重啟。
- shell 的 target placeholder 改為明確替換的 quoted variable。
- 最終程式增加 Python3.12 要求；reviewer 已核對此差異並重跑語法及來源污染負例。

## 獨立執行

`NOCA_UPSTREAM` 指向同一固定上游的獨立 checkout，執行 `make check`：
11 cases、21 次真 CLI、3 次 HTTPS 請求通過。
修改固定來源檔與加入額外 runtime Python 檔的兩個負例都在啟動 CLI 前拒絕，私有副本回收。
一般 sandbox 的 socket 限制已記錄；有界 loopback 實驗經授權外層執行。

## 審查候選的 SHA256

| 檔案 | SHA256 |
| --- | --- |
| `scripts/lab.py` | `cc3f80cbe0edd2411450ed5058667c5c4a63d04d82874958bb155e9dda9c3563` |
| `scripts/cli_bootstrap.py` | `7c83b38e484a5b87a96bc5a5ea186d86738dc719b19f25b0117cdd2d4a781aaf` |
| `upstream.lock.json` | `11db272305b0b57eb87d08eb967ef6955275032dce3a697108e688b272d936a4` |

預設 cache 的 prepare／check／run、遠端 CI 與合併由主導另行記錄。
本審查不代表完整 Codex／桌面整合或 OS 隔離已驗。
