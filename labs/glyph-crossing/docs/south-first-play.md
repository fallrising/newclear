# 南泊位到過礁的初見試玩

本頁給主持人。每次邀一位沒玩過這段航程的人，只交給對方[玩家 ZIP](https://raw.githubusercontent.com/fallrising/newclear/main/labs/glyph-crossing/evidence/playtest/fog-ferry-f2e2772b.zip)。請對方完整解壓，用桌面 Chrome 開啟最外層的「開始.html」。可以說「照平常的方式玩，隨時可以停」。這份包從第二關的南側進港，觀察到第四關靠岸為止。

## 每場一份

場次代號＿＿　日期＿＿　瀏覽器與輸入裝置＿＿　曾玩過哪些章節／看過哪些畫面＿＿

| 觀察時刻 | 玩家首先做了什麼？畫面發生什麼？ | 接著做了什麼？結果如何？ | 求助或提示的時間、原話 |
|---|---|---|---|
| 看到渡船，到登船為止 | | | |
| 第一次搬箱，到配平出航或停手 | | | |
| 第一次選線，到第四關靠岸或停手 | | | |

在同一處再試就加一列，記第幾渡、起始位置與結果。若一開始就成功，記下第一次選擇。若在第二關停手，第三、四關填「未到達」。玩家主動求助時，先記原話和當時畫面，若給了提示，另外標明提示前最後一次自行選擇。

等玩家停手再問「剛才發生了什麼？」或「當時你在看哪裡？」留下玩家原話，另記主持人的推測。連續三次用同一方法失敗，可在這段結束時回問；玩家選擇停止就結束。把「初次成功」「失誤後自行修正」「提示後修正」「仍卡住」「自行停手」「未到達」分別記錄。第四關的三道礁門分渡記錄。第一次就過或之後才改對，若玩家沒說原因就填「未知」。

Neon 審看 320px 實拍後，建議主持人記下兩個細節：玩家是否主動提到渡船與泊位的魚印，以及挪箱後是否提到船的白色水線或吃水文字。把這些問題留在主持人手上；看到玩家點對泊位或配平，只能記錄操作結果。

這場跳過第一關，無法判斷玩家會不會自己發現救船路線，或記得橋下的魚印。若玩家不懂船夫為何提起橋下，記下這段被跳過的前情。第三關回程貨與[舊碼頭版本](ballast-reef-playtest.md)的開場不同，兩版觀察分開統計。[第一關 AC-3／4 驗收](candidate.md)

## 版本與重跑

遊戲取自 `f2e2772bfb635cdb92730e0cb5a6cc8a81c88045` 的十關包，保留其 40 個遊戲與授權檔案，將原來的開場說明換成最外層的玩家入口。玩家 ZIP 的 SHA-256 為 `ca83cfe8c15ec5802c0ccf3d4b41422897c1b5c75653c2098d21d81cfabe26a6`。

在含有上述提交的 checkout，從 `labs/glyph-crossing` 執行以下命令。將 `CHROME` 設為 Chromium 執行檔路徑。瀏覽器測試會從玩家入口開場，實際操作登船、配艙、偏載退箱、過礁與返回。

```sh
set -e
trial=$(mktemp -d)
python3 experiments/package-south-trial.py "$trial/rebuilt.zip"
cmp "$trial/rebuilt.zip" evidence/playtest/fog-ferry-f2e2772b.zip
python3 -m zipfile -e evidence/playtest/fog-ferry-f2e2772b.zip "$trial/試玩"
npm install --prefix "$trial" --no-save playwright-core@1.62.1
cp experiments/verify-south-cargo.mjs "$trial/"
SOUTH_TRIAL_DIR="$trial/試玩" node "$trial/verify-south-cargo.mjs"
```
