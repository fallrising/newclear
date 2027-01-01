# 固定上游來源

來源為 [jev-chat/jev-chat-jarvis-mac](https://github.com/jev-chat/jev-chat-jarvis-mac)，
固定 revision `cbf6fe45aedbe78652c46fe87357ae4761dd9a79`；取得日期 2026-12-30。
下列檔案由 GitHub App 讀取，以原始 UTF-8 bytes 保存；未修改原碼、授權或 NOTICE。

| 本地檔案 | 原始路徑 | bytes | SHA-256 |
| --- | --- | ---: | --- |
| [chat_context.py](chat_context.py) | `src/chat_context.py` | 11681 | `bcd7a3fcf9e58078ca4db6dfcb2d3ebade43e18e271359721a14381ad02b0e81` |
| [LICENSE](LICENSE) | `LICENSE` | 1068 | `f48cc447f5cc8a2f76770567defc0e1f9a61e2f234a8fa5c417e451fa382d0e6` |
| [NOTICE](NOTICE) | `NOTICE` | 622 | `0b4dadbbda98f7a2e541e3beabd475286df4d71f3bd9208970195df113162c42` |

[manifest.json](manifest.json) 另外記錄每檔 URL、original_path、revision 與 Git blob SHA。
`python3 -B lab.py verify-upstream` 會核對原始大小、SHA-256 和 Git blob SHA，`make check` 會先跑這一步。
LICENSE 為 MIT；請保留原始著作權和許可文字，NOTICE 也隨來源保留。

Lab 直接匯入這個模組測試引用背景、history gaps 及 8192 字元共同預算。
`Conversations` 必須傳入合成臨時儲存路徑；本 Lab 不使用上游的 home 目錄預設值。
模組的 title-keyed history 並不等同本 Lab 的應用＋會話隔離；後者由原創 `Observation` 邊界提供。
未匯入 upstream `AGENTS.md` 或 `builtin.py`，沒有執行上游 macOS GUI 或中轉服務。
