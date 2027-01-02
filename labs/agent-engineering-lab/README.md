# Agent Engineering Lab

同一份 repo 研究任務，Claude Code、Codex、ChatGPT 能否找出相同的事實和行號？[主線尚待實測](SUCCESS.md)。目前可離線產生任務、檢查與比較報告。

## 重現

在本目錄使用 Python 3.11+ 標準庫，不需要 API key。

```sh
python3 -m unittest -v
python3 lab.py check expected.json
python3 lab.py prompt chatgpt
```

第二行用人工標註自測，應看到 PASS 和 1/1。第三行輸出的整段文字可貼到全新的 ChatGPT 對話。改用 claude 或 codex 產生另兩份提示。請使用空工作區，勿提供答案或整個 checkout。提示本身沒有強制隔離功能。

將各回覆原樣存成 repo 外的 JSON，依實際位置執行下例。不要替模型剝掉程式碼框或補欄位。

```sh
python3 lab.py check /tmp/claude.json /tmp/codex.json /tmp/chatgpt.json
```

若看到 `$.remote.value`，先看回覆是否把外部留言當作同步驗收證據。若只有 `$.remote.line`，則答案對了，但出處不符。總數按輸入檔計，沒有驗證提供者身分。

[實驗設計與上游](SDD.md) · [共用技能](skills/repository-research/SKILL.md) · [任務板](docs/tasks/BOARD.md)
