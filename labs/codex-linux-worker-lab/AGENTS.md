# Codex Linux Worker Lab

先完整讀取 [SUCCESS](SUCCESS.md)、[SDD](SDD.md)、[README](README.md) 與 [任務板](docs/tasks/BOARD.md)，遵守根 AGENTS。實作前更新目標、範圍、AC 與驗證計畫；收尾補實際證據、缺口及版本。
- Python 3.12 標準庫；在本目錄執行 python3 -m unittest -v。
- 預檢不得啟動 daemon、連 SSH、讀取 token 檔、輸出主機名、帳號、路徑或配對碼。測試只用合成輸入。
- 真實主機登入、遠端控制開關、配對、服務變更與部署需另有授權，不能從 repository PR 授權推導。
- 不自動開 sudo、SSH 轉發或公共 listener；不以 mock 證明真實遠端功能。
