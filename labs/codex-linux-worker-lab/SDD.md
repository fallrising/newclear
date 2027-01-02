# Codex Linux Worker Lab — SDD

## 問題與決策

驗證 Linux 無桌面主機是否可承擔 Codex 工作，並從官方桌面 App 或手機控制。M1 固化官方 SSH 路徑、安全邊界與本機預檢；M2 驗證真實遠端使用流程，M3 評估無桌面直接配對。通常使用 Mac/Windows App → 私網 SSH → Linux app-server → workspace；手機經桌面 Relay 控制。Linux Desktop 已有 preview，不是 headless 工作節點的必要條件。

| 路徑 | 成熟度（2027-01-02 查核） | 執行位置 | 風險 |
| --- | --- | --- | --- |
| Desktop Remote SSH | 官方支援 | Linux | SSH 信任、遠端帳號存取、桌面連線可用性 |
| CLI remote-control | Experimental | Linux（實測待定） | 版本及配對 rollout；不能假設支援手機直連 |
| CLI + tmux | 獨立備援 | Linux | 無原生 App 配對 |
| Linux desktop | Preview | Linux desktop | 桌面依賴；Computer Use 未支援 |

## 信任與資料

控制平面只持有必要 SSH 連線權限；每個 Worker 以非 root、無廣泛 sudo 的專用使用者運行，工作區只暴露可釋出資料，模型服務仍接收推理所需上下文。私網 ACL、防火牆和 host key 驗證不能被 sandbox 取代。正式環境、Hypervisor、私人原文、主機 token 與 Docker socket 不提供給 Worker；遠端 app-server 不開公開 port，不設免驗證 transport。SSH 憑證留控制端，不啟用 agent forwarding。Remote Relay 是額外信任邊界，需先審核帳號與資料政策。

## AC 與交付

以 [SUCCESS](SUCCESS.md) 的 AC-01 至 AC-08 為唯一驗收狀態。預檢只報告本機 OS、非 root 判斷、CLI 版本指令與 login status 的退出結果、remote-control help 是否可用；不讀原始命令輸出，不啟動服務，不把 help 成功當配對成功。錯誤／逾時一律非零視為未通過。實驗分離 fixture 與真實整合，不依賴特定私人設備。

## 官方來源（核對日期 2027-01-02）

- [Remote connections](https://learn.chatgpt.com/docs/remote-connections)：SSH config、遠端安裝及 PATH、desktop/mobile 入口、handoff、不要公開 app-server。
- [Dev box](https://learn.chatgpt.com/docs/environments/dev-box)：遠端工具執行與雲端推理的區別。
- [Linux desktop preview](https://learn.chatgpt.com/docs/linux/linux-app)：桌面配套及限制。
- [CLI reference](https://learn.chatgpt.com/docs/cli/reference)：remote-control start、pair、stop 屬實驗性；CLI command 存在不代表帳號可配對。
- [Authentication](https://learn.chatgpt.com/docs/auth)：headless device code；訂閱與 API key 的計費差別。
- [Codex CLI 官方 Releases](https://github.com/openai/codex/releases)：選用機器架構相符且固定版本的 release。

文件為會變動的官方說明；此處不固定虛構的 CLI 版本，實測時記錄具體版本與平台。若後續來源與步驟不符，停止並重新確認，不繞過配對或驗證。

## Visual Worker 擴充（T-0002）

L1 保留 CLI 基線；L2 透過固定版本 Playwright MCP 執行 headless Browser，不要求 Desktop App；L3 以獨立 Xvfb、Xauthority、非 root fixture、xdotool、ImageMagick 與受限 stdio MCP 實驗滑鼠、鍵盤、截圖。兩者使用獨立暫存 HOME，不繼承實體 DISPLAY、登入 profile 或遠端 token。L3 原型只啟動自有合成視窗，不提供任意命令、任意 App 啟動、檔案存取或真實 desktop attach；正式桌面 provider、VNC、Windows adapter 另行設計。

Provider boundary 是工具介面，而不是特定作業系統。L2 MCP 主要使用 accessibility snapshot／selector，L3 MCP 以像素及輸入為核心；兩者都可被 Codex CLI 消費，但並不等於 OpenAI 官方 Computer Use / Browser Use。手機組合驗收在真實配對後才做；不從單獨 MCP、CI 或一次模型結果推論成功。

來源（2027-01-02 查核）：[Computer Use](https://learn.chatgpt.com/docs/computer-use)、[Browser](https://learn.chatgpt.com/docs/browser)、[Linux preview](https://learn.chatgpt.com/docs/linux/linux-app)、[Playwright MCP](https://github.com/microsoft/playwright-mcp)、[Playwright MCP options](https://playwright.dev/mcp/configuration/options)。固定 npm artifact @playwright/mcp 0.0.87 與相依版本、雜湊見 package-lock.json（不是跟隨上游 main）。
