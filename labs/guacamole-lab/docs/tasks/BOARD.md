# Guacamole lab 任務板

## T-1367

需求／認領：[issue #1367](https://github.com/fallrising/newclear/issues/1367)。主導 ChatGPT；owner 已授權 lab、PR、合併。基準 `6a4934d261570ccf52f9047fc4be1837946752d5`。草稿 worker 僅寫本元件，完整 checkout／共享索引／發布由主導整合。時間 UTC。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-1367-1 | 私有且可重入的初始化 | AC-1 | done | 2027-01-01T04:55:00Z | 2027-01-01T05:42:21Z | 2027-01-01T05:45:06Z |
| T-1367-2 | Compose 拓樸與固定映像 | AC-2 | done | 2027-01-01T04:55:00Z | 2027-01-01T05:42:21Z | 2027-01-01T05:45:06Z |
| T-1367-3 | 真實認證及權限 smoke | AC-3 | done | 2027-01-01T04:55:00Z | 2027-01-01T05:42:21Z | 2027-01-01T05:45:06Z |
| T-1367-4 | 合成 SSH/VNC 與拒絕驗收 | AC-4 | done | 2027-01-01T04:55:00Z | 2027-01-01T05:42:21Z | 2027-01-01T05:45:06Z |
| T-1367-5 | 重啟保留資料及明確清理 | AC-5 | done | 2027-01-01T04:55:00Z | 2027-01-01T05:42:21Z | 2027-01-01T05:45:06Z |
| T-1367-6 | 真實私網 VM／手機驗收 | AC-6 | todo | — | — | 2027-01-01T05:00:20Z |

## 合併與驗收證據

- [PR #1373](https://github.com/fallrising/newclear/pull/1373) 於 `2027-01-01T05:42:21Z` 合併；merge commit：`d6644e8db4e5b387b450490cd36dedbc73a07d19`。上表 AC-1–5 的 end 使用此實際合併時間。
- 最後受測 head：`3b1423aab581538472a60315524a5ce2a7fff360`；[runtime run 53095736184](https://github.com/fallrising/newclear/actions/runs/53095736184) 與三個共用 workflow 全部成功，獨立審查通過。兩輪真實登入、權限拒絕、SSH／VNC 輸入、錯誤 host key 拒絕、正常重啟與清理均已執行。
- 合併後回讀 19 個元件／CI 檔案與已驗收內容一致；五個共用索引只新增本 lab，保留同期其他專案。此收尾僅更新任務板。
- AC-6 保持 todo；真實私網 VM、手機、RDP、分享與錄影仍按人工 runbook 驗收。`mainline: incomplete`、`usable_tag: none`，本次沒有部署或 release。
