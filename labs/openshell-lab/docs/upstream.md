# OpenShell 來源與架構

查核：2026-12-28 UTC。`ai-openshell/openshell` 是原 `NVIDIA/OpenShell` 移轉後的同一 repo
（repository ID1166129534）。[移轉說明](https://github.com/ai-openshell/openshell/blob/36f79396a74589c0a97eb562542cc0c44261d287/README.md)
屬 main 的背景資料；本 lab 的 executable 與政策行為固定在 release **v0.1.14**，
commit `7cccb5afd881b06427c0aa0f053f8e429befd348`。

newclear 原有 [Tool Broker 設計](../../../platform/agent-platform/docs/TOOL-BROKER.md)
只引用舊版架構，明說未安裝、未 vendor 或新增 runtime dependency。
本 lab 是獨立實驗，不改既有平台及該提案的實作狀態。

## 在三層架構的位置

OpenShell 提供外層 sandbox runtime、政策與 credential mediation。

| 元件 | 上游職責 | 本輪範圍 |
| --- | --- | --- |
| Gateway | sandbox lifecycle、政策、provider 與管理面 | 不啟動；指定不可達 endpoint 仍可 lint |
| Compute driver／outer fence | 建 workload／supervisor 邊界與出站限制 | 不建立 container／VM，不改 host |
| Supervisor | trusted policy 決策、network mediation、credential 供應 | 不執行，也未驗 credential 注入 |
| Sandbox workload | agent 所在處與 process/filesystem controls | 不啟動 agent；未驗 Landlock/seccomp |
| Policy CLI | 本地解析／轉換及靜態規則 | 執行官方 `policy lint FILE` 正負例 |

完整上游另有 policy prover；本 lab 沒有執行它，也不由 lint 推論形式驗證完成。

## 離線 lint 的精確範圍

[同版官方手冊](https://github.com/ai-openshell/openshell/blob/7cccb5afd881b06427c0aa0f053f8e429befd348/docs/how-it-works/policies/manage-policies.mdx#check-a-policy-file-offline)
明訂 lint 不需 gateway／sandbox，無效檔案非零退出；schema／conversion 問題先停止，
成功解析後可一起回報 safety、credential binding、ambiguity 與 built-in middleware 錯誤。
它不驗 attached provider、external middleware、image identity 或 driver requirements。

配置的預設值必須按版本核對：network endpoint 預設 audit，只記錄而不阻擋；
受限範例必須明寫 `enforcement: enforce`。`access: read-only` 包含所有 path 的
GET／HEAD／OPTIONS；若只要特定 path，應用 explicit allow rules。
這些是政策語義，未在本輪對實際網路執行。

filesystem／Landlock／process 屬 startup 設定，network／middleware 可更新；
base policy 與加入 provider 規則後的 effective policy 也需分別核對。

## 可追溯來源

- [v0.1.14 release](https://github.com/ai-openshell/openshell/releases/tag/v0.1.14)：固定官方 CLI archive 及 checksums。
- [architecture](https://github.com/ai-openshell/openshell/blob/7cccb5afd881b06427c0aa0f053f8e429befd348/docs/about/architecture.mdx)：trusted supervisor、workload、gateway、compute driver 邊界。
- [manage policies](https://github.com/ai-openshell/openshell/blob/7cccb5afd881b06427c0aa0f053f8e429befd348/docs/how-it-works/policies/manage-policies.mdx)：lint 與 runtime 管理的區別。
- [policy schema](https://github.com/ai-openshell/openshell/blob/7cccb5afd881b06427c0aa0f053f8e429befd348/docs/how-it-works/policies/schema.mdx)：欄位、預設與 constraint。
- [上游 lint 整合測試](https://github.com/ai-openshell/openshell/blob/7cccb5afd881b06427c0aa0f053f8e429befd348/crates/openshell-cli/tests/policy_lint_integration.rs)：default／不可達 gateway 都可處理本地政策。
- [LICENSE](https://github.com/ai-openshell/openshell/blob/7cccb5afd881b06427c0aa0f053f8e429befd348/LICENSE)：Apache2.0；本 lab 不提交官方 binary。

release executable pin 與 main 背景研究分開保存；不將現在 main 的規則冒充 v0.1.14 實驗結果。
