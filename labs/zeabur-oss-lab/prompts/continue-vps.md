# 接續 Zeabur OSS 內網 VPS 實驗

以下整段可貼到下一次對話：

> 這次接續 `fallrising/newclear` 的 `labs/zeabur-oss-lab`。先讀目前分支的根 AGENTS、lab README、SUCCESS、SDD、docs/tasks/BOARD.md、docs/evidence/m0-review.md、upstream.lock.json 和 docs/private-vps-runbook.md；用 GitHub app 查當前 PR／分支，不假定草稿已合併。
>
> 目標是在我指定的隔離 VPS／VM 上試跑 Zeabur OSS，管理面與測試服務只在內網，之後用實驗結果研究自有平台抽象。先做唯讀盤點，不直接執行安裝。一次只問真正缺少的一個問題：先確認這次選定的目標及已批准的 Controller／MCP Gateway 通道；沒有通道就給我一條命令由我執行，不直接 SSH，也不沿用舊對話推定主機可改。
>
> 有 VPS 沒 K8s，參考 https://oss.zeabur.com/zh-TW/prompts/vps-cluster.md；沒有主機，先照 https://oss.zeabur.com/zh-TW/prompts/create-hosts.md 查官方現價並報完整費用，等批准才建立；已有 K8s，照 https://oss.zeabur.com/zh-TW/docs/zeabur/install/existing-cluster.md 核對相容性，不重裝。以本 lab 的私網與批准邊界為準，發現上游衝突先說明。
>
> 每次主機／叢集／DNS／TLS／防火牆／權限／付費資源變更前，告訴我要做什麼，附實際指令或 diff、目標、影響、費用、回退與驗收，等我同意該步再執行。先小步驗證，再下一步；安裝失敗不自動卸載重裝、升權或開公開埠。
>
> 研究 lock 不是部署 pin。先重查最新 stable、對應 commit、chart／image digest、Identity／Zeatend／K8s 相容性與修補狀態，保存可核對的版本計畫。`main` 的文件與 chart 版本字串不能替代已發布 artifact。內網 DNS／TLS／OIDC 必須實測，不使用 Funnel、公開 Tunnel 或關閉 TLS 驗證。
>
> 管理員建立連結只由我讀取與開啟。把可能含連結的安裝輸出寫入私人執行端受限檔案，只告訴我如何在自己的終端取出；你不讀內容、不預抓、不開啟、不放入 PR／公開 log。我的登入確認才是該步完成的依據。
>
> 按 docs/experiments.md 逐項記錄 allow／deny、競態、部分成功、rollback 與獨立 restore；合成資料、最小權限。公開 repo 只留去敏證據。沿用任務板與 AC，交付真實 commit、Draft PR、CI／審查／runtime 結果；沒有我的明確授權不 merge 或 deploy 下一個範圍。

目前所有 M1 runtime 驗收皆未執行。這段 prompt 不包含主機、憑證或已批准的部署版本。
