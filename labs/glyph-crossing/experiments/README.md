# 霧渡口代理試玩實驗

## 問題與事前決策

在相同場景與操作預算下，玩家代理能否自行完成採木、修橋與點燈？文字狀態能協助它走到哪一階段？此輪只觀察既有第一關，AC-3、AC-4 真人參與依 owner 指示延期。

- 每個模型、每個條件各開一局全新的 pi 工作階段及瀏覽器，固定 seed 7，模型不取得攻略、SDD、原始碼或其他局的動作。每格僅一局；結果用於找出值得追查的設計問題。
- 支援影像的路由在 hud 組取得場景截圖及實際 HUD 字串。pixels 組取得同鏡位的無 HUD 場景圖。這樣兩組的差異只有狀態文字。純文字路由的 hud 組單獨註明；其 pixels 格標為不支援。
- 所有玩家可用四方向、E 和 R。每次最多四個按鍵，每局最多十二輪觀察，時間上限 180 秒。三種路由可平行，各路由的兩局依序執行，以減少同一供應商的並行請求。不同硬體、延遲與模型服務負載可能影響限時結果。
- 主控逐鍵讀取遊戲狀態以核對完成、歸因與統計。純畫面組的玩家看不到這份紀錄。記錄失敗互動與觀察輪數，即使局中斷也保留已執行的動作，供事後重建。
- 分開記錄遊戲未解、服務錯誤、逾時及能力缺口。保留原始嘗試，避免把基礎設施問題歸因給遊戲，或因重跑成功而高估通關率。

HUD 回饋保留上一批每一鍵的遊戲文字；兩個可視組都只在批次結束取得一張螢幕截圖。因此有文字時也多了批次內的中間回饋。失敗互動定義為按 E 得到「無法施工」。移動被邊界、河槽或未砍的樹擋住另計。通關由主控讀取遊戲回報的完成訊息、座標 (7,3) 和已修的橋況確認。

## 重跑與核對

從 labs/glyph-crossing 執行，使用設定好三個 provider 的 pi 1.7.0、桌面 Chrome、Node.js 及 playwright-core 1.65.1。pi 或 Chrome 不在預設位置時可用 PI_BIN、CHROME 指定執行檔。每次使用新的結果目錄，程式會拒絕覆寫已有的單格報告。

```sh
npm install --no-save --package-lock=false playwright-core@1.65.1
result_dir=$(mktemp -d)
for pair in deepseek/deepseek-flash opencode-go/glm-5.3 openai/gpt-6.2-sol; do
  provider=${pair%/*}
  model=${pair#*/}
  for arm in hud pixels; do
    node experiments/player-trial.mjs "$provider" "$model" "$arm" "$result_dir/$provider-$arm.json"
  done
done
node experiments/summarize.mjs "$result_dir"
```

用 `node experiments/summarize.mjs evidence/player-matrix` 可離線核對本次報告中的計數、按鍵順序及通關終態。重跑模型會產生新的決策；需要檢視特定設計問題時，先看該局 JSON 的 steps 與每一鍵的 status。

## 版本與決策來源

本輪遊戲取自 newclear `7ca973df066c03d38dec94e8aceea19798184b8b`。以獨立副本執行原版 verify.mjs，鍵盤 AC-1/2 通過，Chrome 153.0.8010.12、SwiftShader WebGL2、瀏覽器錯誤為零。其五個執行檔的合併 SHA-256 為 `89d5cdd5e26049a7c7f25834b9e3ee2977572a0f30ceaa425adc2203f3094c0a`。本輪提示同樣給出東岸號燈這個終點、可用按鍵及回覆格式。純畫面指每輪的遊戲觀察只包含截圖。

owner 確認 DeepSeek 採 pi 已設定的新版本。實跑以 get_state 核對供應商、精確模型 ID、顯示名稱、影像能力與 low thinking，並核對每輪回覆路由。DeepSeek 的 ID 是 deepseek-flash，顯示名稱為 DeepSeek V4.1 Flash。opencode-go/glm-5.3 的目錄只接受文字，所以保留其文字局，圖片格於送出模型提示前結束。OpenAI 使用 pi 現有的 openai/gpt-6.2-sol。

[純畫面多局重測](../evidence/visual-cues/README.md)使用可選的 visual-cues 參數。可在該輪提交版本執行 `node experiments/review-visual-cues.mjs`，以 rules.js 重播八局紀錄，核對每鍵狀態並列出首次採木、修橋、到塔的按鍵序號。
