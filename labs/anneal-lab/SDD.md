# 用 Anneal 驗證 Rust 配額決策

設計階段 · 2027-01-01 · [驗收與進度](SUCCESS.md)

## 實驗要回答的問題

在同一份規格下，能否拒絕兩個能編譯的錯版，又允許行為等價的重構？若重構後要改證明，額外工作比維護測試多多少？本輪只建立計劃。後續先做獨立 lab，再決定是否挑選真實 Rust 元件試用。

## AC-01　從呼叫端定義正確行為

假設三個數量單位一致。配置端允許剛好用滿，稽核端要求已超額時連零需求都拒絕。這兩條是實驗假設，移植時須用目標元件的文件和實際呼叫端重新確認。

`can_reserve(capacity: u64, used: u64, requested: u64) -> bool` 接受所有三元組，必須正常終止且不 panic。將三者**各自先轉成自然數**，回傳 true 若且唯若 used + requested ≤ capacity。雙向條件能排除永遠拒絕的實作。不可預先假設 used ≤ capacity 或加法不溢位。

建議將決策放在單一、無一般或建置依賴的 library crate。以下是候選實作，尚未驗證。

```rust
pub fn can_reserve(capacity: u64, used: u64, requested: u64) -> bool {
    used <= capacity && requested <= capacity - used
}
```

左側先排除超額，右側才做減法。測試端用 u128 分別擴寬再相加，兩個 u64 的總和最多需要 65 位。Lean 端直接描述數學關係，避免複製實作分支。

| capacity | used | requested | 預期 | 用意 |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | true | 空容量 |
| 100 | 80 | 20 | true | 剛好用滿 |
| 100 | 80 | 21 | false | 差一單位 |
| 100 | 101 | 0 | false | 舊狀態已超額 |
| MAX | MAX | 1 | false | 加法環繞時會誤放行 |
| MAX | MAX | 0 | true | 最大合法值 |

MAX 代表 u64::MAX。配額判定只針對單一快照。兩次同讀已用 80、各申請 15 都會通過，合計卻達 110。整合方須另外驗證交易內重查或條件更新，並行測試應確認最多一筆成功。此次不接資料庫。

## AC-03　建立可重跑的對照組

在乾淨 x86-64 Linux glibc 環境選定一個已發布的 alpha，記錄版本、來源 tag、工具鏈摘要及 target。下列命令是後續操作草案，ANNEAL_VERSION 填入已核對的確切版本。先核對該版 help 與文件。以非特權身分在空白工作目錄執行，正式驗收環境與 Worker 可寫快取分開。

```sh
cargo install --locked "cargo-anneal@${ANNEAL_VERSION:?pin a release}"
cargo anneal setup
cargo anneal --version
cargo anneal init --standalone --proof-dir smoke
cargo anneal verify --request smoke/request.json --receipt-out baseline.json
```

確認選中 zero 並正常回傳零。只把 smoke/lib.rs 的回傳值改成 1，重跑並將輸出改名為 negative.json。確認因原命題不成立被拒絕。還原後另存 restored.json。三次分開保存命令、退出碼和診斷。若工具安裝、隔離或語義支援失敗，先記錄阻塞點。

## AC-04　把規格綁到實際 Rust

1. 在 lab 下建立 quota/，先以表內案例和 u128 參考運算測試真實函式，執行 cargo test 與 cargo test --release。保留 Clippy。涉及 unsafe 的後續候選另跑 Miri。
2. 在 quota/ 執行 cargo anneal init。規格審查者先確認 proof/Spec.lean 涵蓋全部輸入、正常回傳和雙向結果，並用表中正反例檢查規格。固定規格及其依賴、函式選擇與編譯設定。證明作者在 proof/Proof.lean 完成產生的待證命題。
3. 在 quota/ 執行下列命令。從產物核對擷取的 MIR、被選函式與命題。每次使用新輸出路徑。

```sh
cargo anneal verify --manifest-path Cargo.toml --proof-dir proof \
  --select can_reserve --receipt-out ../quota.json --artifacts ../quota-evidence
```

4. 分別把最後的比較改成嚴格小於，以及將整個函式體換成 used + requested <= capacity。每次從正例出發，固定規格與設定。前者以 100、80、20 重現，後者以 MAX、MAX、1 重現。分開記錄溢位檢查關閉時的錯誤回傳與開啟時的 panic。若版本支援，以 --overflow-checks 另建一組完整基線和錯版，不能混用兩組結果。
5. 對每個錯版保留測試反例與正式驗證診斷。舊證明失效可能只是 MIR 變了。超時、資源耗盡、編譯失敗、unsupported 或缺少證明均不能單獨證實行為錯誤。

## AC-05　重構成本與採用決策

以 u128 擴寬加法重寫正例，保持公開簽名與規格。先跑原測試及原證明，若需修證明只改 proof，記錄耗時和差異。第二個乾淨環境再跑一次。若捕獲不支援，記下版本與最小拒絕原因，保留測試路徑。

每次記錄來源 SHA、工具版本、scope、target、features、panic、overflow、MIR profile、退出碼、警告、taint、假設與未驗範圍。分列測試和證明的冷／暖執行時間、峰值記憶體、人工修改時間。公開報告只放去識別摘要，原始產物留在隔離工作區。Reviewer 核對此次收據與實際提交及規格，拒收跳過 kernel replay、含未解除的證明洞、意外縮小範圍或放寬契約的結果。

若正例與重構均可重跑、兩錯版有獨立反例且驗證拒絕原因相符、無未解警告或放寬旗標，再選一個規則穩定的整數函式做非阻塞 PR 試點。評估報告須列出相對測試多得到的證據和增加的維護時間。若代價不可接受或模型不涵蓋目標，保留契約和反例測試，暫緩接入。撤回試點只移除選用的驗證工作，不改服務依賴。任何全庫必要檢查另議。

## 依據與限制

上游仍屬 alpha。優先使用純量範圍。實驗性指標模型、外部呼叫及整個服務的安全性均不在結論內。以下固定研究快照，執行時另記實際發行版。

- [Anneal 概覽及可信假設](https://github.com/google/anneal/blob/67c96c46aa870c93d8bb0d4df4c82c163db879af/README.md)
- [工具鏈與支援範圍](https://github.com/google/anneal/blob/67c96c46aa870c93d8bb0d4df4c82c163db879af/docs/alpha.md)
- [規格審查](https://github.com/google/anneal/blob/67c96c46aa870c93d8bb0d4df4c82c163db879af/skills/spec-authoring/SKILL.md)
- [CLI 與結果判讀](https://github.com/google/anneal/blob/67c96c46aa870c93d8bb0d4df4c82c163db879af/trusted/cargo-anneal/skills/cargo-anneal/SKILL.md)
