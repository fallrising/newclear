# 西岸繫纜樁試作

**產品決定：維持原版西岸。** 第一關要求玩家先辨認斷橋、再採木修橋。Opus 5.5 提議用一座低於旅人半身的靜態繫纜樁交代渡口用途，Neon 指定西岸水線、矮 T 形木頂與盤繩。DeepSeek Flash 4.1 實作兩版，GPT-6.2 Sol 撰寫獨立測試。候選版保留為可重現的場景補丁。

| 固定鏡位，左原版、右試作；上排每幅 320 × 180，下排為局部放大 | 開場差異（含陰影） | 美術與產品判讀 |
|---|---|---|
| [第一版：矮木樁](small.png) | 1,540 像素，x 544–645、y 409–487 | Neon 在放大圖認出木頂、鐵箍與盤繩，縮圖只剩岸邊一個棕點。 |
| [第二版：加寬並移近橋頭](wide.png) · [原尺寸實拍](opening.png) | 8,143 像素，x 526–669、y 364–469 | Opus 和 Neon 各自查看縮圖，均認為淺色橫木與底座讓斷橋旁像是又有一條通路，決定撤下。 |

以 Chromium 158、SwiftShader、seed 7、時間 12、DPR 1 及無 HUD 鏡位測試。兩版與基線均通過斷橋阻擋、採木、修橋、到塔、重置，瀏覽器無報錯；各自重置後與開場的差異為零。第一版通過畫面範圍檢查，第二版改變 0.88% 像素，寬 144 像素，超出原定 128 像素上限。保留此失敗結果。真人初見試玩與獨立美術驗收仍待進行。

## 重拍

從倉庫根目錄執行。先將 CHROME 環境變數設為 Chromium 執行檔的絕對路徑。兩份補丁均以同一個基線為起點。

```sh
npm ci --prefix labs/glyph-optics
run=$(mktemp -d)
lab=labs/glyph-crossing
base=b9c9862334598244ca40e65d48fe3cec9eb8cbd4
for version in original small wide; do
  mkdir "$run/$version"
  git archive "$base" "$lab" | tar -x -C "$run/$version"
done
for version in small wide; do
  (cd "$run/$version" && git apply --unidiff-zero "$OLDPWD/$lab/evidence/mooring/$version.patch") || exit 1
  PUPPETEER_PATH="$PWD/labs/glyph-optics/node_modules/puppeteer-core" \
    node "$lab/experiments/verify-mooring.cjs" "$run/original/$lab/index.html" \
    "$run/$version/$lab/index.html" "$run/$version-shots"
done
```

第二版會在輸出截圖與量測後，以範圍斷言失敗結束。
