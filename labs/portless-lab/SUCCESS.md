---
project: labs/portless-lab
purpose: 固定 Portless 套件的本地命名路由、動態 port 與 worktree 生命週期實驗
kind: lab
mainline: complete
usable_tag: none
reviewed: 2027-01-01
source_commit: 6c998a7dc4ef718535f57d8c15f10d9e6183cc09
---

# Portless lab 成功契約

## 主線與範圍

[SDD](SDD.md) 定義 M1：讓讀者執行真 Portless，觀察它相對於 hosts／靜態反向代理增加的服務登記、port 分配、worktree 命名與程序清理。
owner 直接授權新增 lab，首次交付為 Draft PR；2027-01-01 已追加合併授權。這不是生產 gateway、完整開發環境隔離或 VPS 部署。

## 驗收條件

| AC ID | Given / When / Then | 狀態 | 證據或缺口 |
| --- | --- | --- | --- |
| AC-01 | Given Node24 與 lockfile，When 乾淨安裝及啟動 demo，Then 使用固定的真 Portless 套件並提供可重現入口。 | passed | [乾淨安裝與 README demo](docs/evidence/2026-12-29.md)。 |
| AC-02 | Given 兩個本地 HTTP app，When 依 hostname 請求同一個 proxy 並以不同後端 port 重啟其中一個，Then 回覆身份正確且公開 URL 保持相同。 | passed | [真代理、同名拒絕與換 port](docs/evidence/2026-12-29.md)。 |
| AC-03 | Given 真 Git linked worktrees，When 用相同 app 名稱啟動，Then 可觀察不同 worktree URL，且查詢回傳對應路由。 | passed | [雙 linked worktree 實跑](docs/evidence/2026-12-29.md)。 |
| AC-04 | Given 本次建立的 app／proxy，When 正常終止或遇到啟動失敗，Then 有界清理自己的程序、路由與狀態；未知服務不可冒充成功。 | passed | [正常清理、啟動失敗與強制停止回歸](docs/evidence/2026-12-29.md)。 |
| AC-05 | Given 完整 checkout，When 執行文件／索引檢查、root CI 與獨立審查，Then 保存可核對證據、版本與未驗範圍並交付 Draft PR。 | passed | [本地 gates、獨立 ACCEPT、4項遠端 CI 通過；Draft PR1363](docs/evidence/2026-12-29.md)。 |

## 現況與缺口

M1 原定的本機 HTTP 實驗已完成：真 Portless runtime、7項測試、README 操作入口、本地 repo gates、獨立審查與遠端 CI 均有[固定版本證據](docs/evidence/2026-12-29.md)。2027-01-01 合併授權後整合當前 main；本次整合與覆驗紀錄另列於同一證據文件，最新 CI 與實際合併狀態見 [PR1363](https://github.com/fallrising/newclear/pull/1363)。任務板的 done／end 只在取得實際合併時間後補記。

HTTPS／CA、WebSocket／HMR、MCP、LAN／Tailscale、完整平台接線及 macOS runtime 不在 M1 實跑範圍；後續擴充另立里程碑。

## 啟動與驗證

見 [README](README.md)。入口為 `npm ci --ignore-scripts`、`npm run check`、`npm test`、`npm run demo`。

## 可用版本

`usable_tag: none`：本輪授權為合併，未授權 release／打標。`source_commit` 保留已驗證的 runtime 實作 commit；合併整合不修改本 lab 的程式、測試、依賴或 workflow，套件來源另記於 lock。
