# T-0008 本機工作室驗證

本輪交付本機可用的唯讀 3D 辦公室與單一 Claude Code 前景工作上報。公開環境、release 與 usable tag 留待 owner 另行批准。基準為 `1919839989c28f2c1790f82c51222d916312fd80`。

| 驗證範圍 | 環境及觀察 |
| --- | --- |
| 持久化 | Wrangler 4.156.0、真 workerd 與 SQLite DO。重啟後仍維持版本、時間、去重及限流；併發同版本寫入只有一筆成功。 |
| 角色路徑 | 房間與家具共用實際碰撞範圍。12 個目的地的 132 個有向組合、通過門洞、避開桌椅、途中重新規劃均通過。 |
| 3D 互動 | 本機 Firefox 159、WebGL2 軟體繪圖、真實桌面與手機尺寸 viewport。驗證八個狀態、雙向協作、夜間、斷線、過期警示、減少動態效果、觸控相機與 context loss 後的文字頁。使用明示的合成測試輸入。 |
| 真實宿主 | Claude Code 2.1.317、Claude Sonnet 5.5，由既有訂閱執行受限且無敏感內容的一次性任務。最終 hook 的成功工作回報 revision 7–9（thinking、terminal、done），故意失敗的工作回報 10–12（thinking、terminal、error）。以 Firefox WebGL2 實際 3D 頁面逐次重抓狀態，六筆版本的狀態文字均相符；正常使用時輪詢約每 15 秒，短暫狀態可能跳過。兩次原生 SessionEnd 的 reason 均為 other。加入鎖等待逾時的故障標記後，再由真宿主上報 13–15（thinking、terminal、done），三次畫面也相符。 |
| 合成示範 | `npm run demo` 在 loopback 同一個來源提供網頁與 `/state`。實際頁面顯示模擬資料與四位角色，分別以桌面及手機寬度查核。 |
| 正式環境 | 依 owner 決定另行批准。正式 DNS、雲端儲存、使用量及撤回仍待演練。 |

本機示範實機截圖：[桌面](local-office-desktop.png) · [手機尺寸](local-office-mobile.png)。

[候選 0925b05 的 Chrome 及 workerd CI](https://github.com/fallrising/newclear/actions/runs/46663095534) 通過。本機完整 Node 測試 67 項通過。Claude Opus 5.5 接受整合邏輯，再獨立審閱鎖等待逾時的故障標記與實際爭用測試，接受修正。開發、後續驗證及最終候選 CI 連結見 [PR #1307](https://github.com/fallrising/newclear/pull/1307) 與[任務板](../tasks/BOARD.md)。
