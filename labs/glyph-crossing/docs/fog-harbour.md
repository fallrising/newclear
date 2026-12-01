# 霧港航程

渡船穿過礁群後抵達潮閘。沿內河的工匠、守鐘人和水手都在替霧裡的船找回港路。各關可從前一關的結局繼續，也可在本機單獨開啟。方向鍵與畫面按鈕都能操作，按 R 可從本關開頭重來。

agy Neon 繪製各地的 SVG 場景，互動機構疊在場景前景。Claude Code Opus 5.5 審查關卡規則和實作，GPT-6.2 Sol 實作玩法與逐關操作測試，DeepSeek Flash 4.1 參與接關驗證。真人初見觀察仍待收集。

## 第五關　潮閘

在剖面的三段水道間操作入口閘、水輪和出口閘。進船時先對齊港口水面，關好入口後再升水，直到閘室與內河齊平。兩扇閘不能同時打開。Opus 推演出十步解，並指出船進閘後若再開入口，提示會把它寫成第二次進船；現在會告知船仍在閘室。

[開啟〈潮閘〉](../lock.html) · [桌面開場](../evidence/passage/lock-desktop-start.png) · [窄螢幕通關](../evidence/passage/lock-mobile-win.png)

## 第六關　霧鐘

三座鐘分別刻著圓、方和三角，對岸的求援船將一段鐘訊亮成一列記號。玩家依序敲鐘，再走到右端轉報臺送出，三段皆正確時守鐘人派船接應。圖形和文字一直留在現場，靜音也能玩。採納 Opus 的短序列檢查：只要已敲的一記有錯，就直接指出位置；長按擦去鍵也只抹掉一記。

[開啟〈霧鐘〉](../bells.html) · [桌面開場](../evidence/passage/bells-desktop-start.png) · [窄螢幕通關](../evidence/passage/bells-mobile-win.png)

## 第七關　吊橋

三段橋梁各有重量。先在等長吊臂的一側加減配重，再抬高梁身、移到橋墩上方，下降對準金邊槽口才能固定。吊著低處的梁橫移會被已鋪好的橋面擋住，升起即可脫困。Opus 確認三段皆可解，並指出多個橋槽同時空著；滑車現在會報出當前位置和目標槽。

每扣上一段，木板前緣的黃銅條就延長一截，該段橋燈也會亮起。第三段扣好後，等在西岸的守橋人提著工具箱，沿三盞燈走到對岸。想看他過橋可以留在原地，也可以立即接續第八關。開啟「減少動態」則直接看見他站在東岸。

[還差最後一段](../evidence/passage/crane-two-spans.png) · [守橋人送工具過橋](../evidence/passage/crane-crossing.png)

[開啟〈吊橋〉](../crane.html) · [桌面開場](../evidence/passage/crane-desktop-start.png) · [窄螢幕通關](../evidence/passage/crane-mobile-win.png)

## 第八關　風帆

三段水道風力不同。玩家看風帶選船頭方向，趁側風吹滿帆；強風需要縮帆，弱風需要展帆。迎風時船會停住，走錯浮標門可在該段重選航線。Opus 發現舊的斜線預覽落在浮標本身；現版預覽直接指向下一個落點，測試逐段比對船線和浮標門中心的座標。

[開啟〈風帆〉](../sail.html) · [桌面開場](../evidence/passage/sail-desktop-start.png) · [窄螢幕通關](../evidence/passage/sail-mobile-win.png)

## 第九關　鏡室

塔內一束光要穿過六面可轉動的鏡子和兩道擋板。每次旋鏡後重新追蹤光線，畫面和通關共用同一條實際光路。Opus 從程式推演出經六鏡進入接光筒的路線，並指出從右側碰上擋板時光線穿入板內；現版依入射方向停在相應的板面。

在桌面或手機可直接點鏡面或鏡牌選取，再按 E 或「旋鏡」轉動。鍵盤可用方向鍵，也可用 Tab 移到有名稱的鏡子，按空白鍵或 Enter 選取。選中時鏡座外會出現帶刻度的金環。

Neon 將六塊鏡牌移到鏡面的左上方，使鏡名避開光路。在 320px 畫面，原先穿過「丁」字的垂直光線，現在離字形外框 11.3px。每面鏡子的可按區域至少 44 × 44 CSS px。[改前手機開場](../evidence/passage/lens-mobile-before.png) · [新版手機開場](../evidence/passage/lens-mobile-start.png)

[開啟〈鏡室〉](../lens.html) · [桌面開場](../evidence/passage/lens-desktop-start.png) · [窄螢幕通關](../evidence/passage/lens-mobile-win.png)

## 第十關　歸燈

站上塔頂後，要用燈光引三艘舊識回港。燈匠舟帶來纜繩，壓艙渡船需要深水，裂帆的號燈船需要堤岸擋風。泊錯的船仍能挪到合適的空泊位。全員平安後，港燈在天光裡亮起，可回到第一關。依 Opus 的試算，錯誤提示先說明水深和風況；最後一艘靠岸時焦點移到結語，按住 Enter 也能讀完再離開。

全程實拍回讀時，Opus 建議初見試玩特別觀察三處：玩家會選哪個輪子調整潮閘水位、能否在 320px 畫面認出已接起的三段橋面，以及能否從鏡面讀出當前角度。後續已調整鏡牌位置，初見玩家的辨識情形仍待觀察。

[開啟〈歸燈〉](../homefire.html) · [桌面開場](../evidence/passage/homefire-desktop-start.png) · [窄螢幕通關](../evidence/passage/homefire-mobile-win.png)

## 十關離線版

完整解壓後，開啟 `fog-ferry/index.html` 從霧渡口出發，也可直接開啟個別關卡。在桌面 Chromium 158 實測從第一關到終章，最後循連結回到第一關；另在 320px 觸控模擬由第五關連玩到終章。兩條路線都在停用網路的狀態下走完。

[下載完整遊戲](../evidence/passage/fog-ferry-ten.zip)。此包 SHA-256 為 `b15cb63b670e5a96c42ef643ae4212bb8c79f32d0e22a2ecc7da7973d437633a`。

從 `labs/glyph-crossing` 重建與驗證：

```sh
npm ci --prefix ../glyph-optics
python3 experiments/package-voyage.py /tmp/fog-ferry.zip
unzip -q /tmp/fog-ferry.zip -d /tmp/voyage-test
CHROME=/path/to/chrome PASSAGE_GAME_DIR=/tmp/voyage-test/fog-ferry node experiments/verify-passage.cjs lock bells crane sail lens homefire
```
