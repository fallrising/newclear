# 實驗與後續整合

## M1：真 Lite CLI，本機合成 controller

本輪回答「外部 agent 能否不呼叫模型，透過 NOCA 發送操作、辨識失敗並檢查持久紀錄」。
被測程式是固定 upstream；HTTPS server 是合成回覆端，不真的執行傳入命令或操作 GUI。
請先看 [SDD](../SDD.md)、[SUCCESS](../SUCCESS.md) 和 [evidence](evidence/README.md)。

工作目錄為 `labs/noca-lab`，Python3.12、Git、Make 與 uv0.13.9。

```sh
make prepare
make check
make run
```

`prepare` 下載固定 Git commit、核對來源並安裝 upstream `uv.lock` 的依賴。
`check/run` 使用準備好的環境，缺來源／依賴時應失敗，不自動下載。
Runner 建立新的暫存 HOME、config、state、TLS 材料及 loopback server，結束後回收。
它會多次啟動真 `noca-agent`，以跨程序結果核對 session 與 SQLite；stdout 報告只保留合成摘要。

| 觀察 | 要核對的層級 |
| --- | --- |
| 無 model config 的 Lite session 與 route catalog | 不需要模型 provider；catalog 是靜態路由表 |
| 有效 HTTPS 請求 | 有使用合成 token 和受信任的本機憑證；傳輸真實，controller 業務行為為替身 |
| session 衝突與終止 | 真 CLI／SQLite 狀態跨程序持續 |
| 非法 path 或未列出的 route | CLI 拒絕，controller 計數不能增加 |
| HTTP422 回覆 | CLI exit0 仍可能成立；檢查 status_code、body 與 error_count |
| 不受信任的憑證 | transport failure，不能透過停用驗證讓測試成功 |
| audit 與 response headers | named-field request 遮罩、response body 不持久化、set-cookie 不回傳 |

報告的 `passed` 只表示上述判斷成立。若 controller 固定回覆成功，並不表示該字串中的
命令真的執行。不要把 mock 的 terminal response 寫成目標 OS 命令驗收。
Python 層網路限制若有啟用，也不代表 OpenShell 或 kernel network enforcement。

## 後續完整 Codex整合（未執行）

此節是下一層實驗的操作設計，不屬於本輪通過結果。環境需要可用 Docker engine、
相容 OpenShell、disposable target controller，以及支援 Responses API 的模型 route。
模型呼叫可能產生費用，須先另行明確設定預算與端點；本 lab 不自動呼叫。

1. 依固定上游 [quickstart](https://github.com/NVIDIA/NOCA/blob/3e901c089916543881f0ca2b10014e2e4ef0be1e/hosted_docs/docs/quickstart/index.mdx)
   準備 gateway、router 與 target，先核對各服務 readiness。
2. 在固定 upstream checkout 建置 `3p_agents/codex` 的 `noca-codex:local`。
3. 遵循 [Codex README](https://github.com/NVIDIA/NOCA/blob/3e901c089916543881f0ca2b10014e2e4ef0be1e/3p_agents/codex/README.md)
   設定 `noca/general` Responses route，建立獨立 sandbox 後 link disposable target。

```sh
# 以下需要已準備完成的完整 NOCA host；本輪未執行
noca sandbox create --codex --name codex-lab
# 先將下一行的值替換成實際 disposable target 名稱
TARGET_VM='replace-with-disposable-target-name'
noca sandbox link codex-lab "$TARGET_VM"
noca router probe codex-lab
noca task start codex-lab --task-id observe-1 \
  --query 'Take a screenshot and describe the disposable desktop. Do not change files or applications.'
noca task status codex-lab --task-id observe-1
noca task events codex-lab --task-id observe-1
noca task result codex-lab --task-id observe-1
```

4. 先做唯讀觀察，再做「在文字編輯器建立含固定合成內容的檔案」：比較桌面畫面、檔案內容與 task events。
5. 同題分別以 shell-only、已有 computer use、NOCA Codex 執行，記錄能否操作、模型請求／費用、耗時、錯誤與重試。
   同時固定模型、prompt、target image、初始狀態與停止條件；不同模型或宿主的結果不能直接歸因於 NOCA。
6. 分別測試 pause → resume、stop → 終態不可 resume（新工作用新 task ID），
   以及過期觀察重新取樣；確認不重播結果未知的修改，只保留去識別摘要。
7. 依上游資源管理命令移除本次建立的 sandbox／target；先保存必要合成產物，不碰既有資源。

通過條件至少包括：真 Codex binary 啟動、Responses route 實際收到請求、controller readiness、
畫面與動作對應、目標檔案讀回、事件與錯誤核對、資源清理。
僅 router probe 或 task start 成功不算完成；目前這些項目均未驗。
