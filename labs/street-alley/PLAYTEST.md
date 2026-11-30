# AC-4：一次完整真人試玩

主持人先在本機 `npm ci && npm run build && npx vite preview --host 127.0.0.1`。每人另開新頁籤，由同一個 `main` commit 開始。找三位沒有看過地圖的人，不先展示 README、測試紀錄或攻略。告知只記匿名觀察，不錄影、不收帳號。

只說：「請玩一輪。你可以隨時停止。」從第一次點開始起計連續經過秒數，暫停與失敗重試都算。到 300 秒結束觀察；不要提示要按哪個鍵或何時重開。記首次獲勝、首次勝後自行重開的秒數，沒有發生就填 null。若主持人提供提示，prompted 記 true，該次不算成功，不以新人替換。三人均完成觀察後才評分。

每人問：你為何選那條路？若失敗，發生了什麼？是否想再玩？先記原話，不把主觀回饋併入通過數。只在本地保存三筆匿名 JSON，例如單筆形狀 `{"firstTime":true,"prompted":false,"winSeconds":null,"restartSeconds":null}`。不要提交可識別內容。將三筆放入同一陣列後執行 `node trial-report.mjs /path/to/observations.json`。至少兩人未受提示、五分鐘內獲勝並重開才符合 AC-4。報告需另外記 build commit、裝置與觀察限制。

尚未招募真人；測試評分器的合成資料不是驗收證據。
