# 字元光學台｜Web 3D 渲染選型

**問題**：移動鏡頭或角色時，樹上的一道傷痕能否留在同一塊樹皮，而不是跟著螢幕像素滑動？本案是獨立 Three.js/WebGL2 實驗，不承擔多人規則。以 [Ansenjeo 的技術說明](https://x.com/Ansenjeo/status/2111682695025557953) 為動機，不假設原作者使用 Three.js。[ESCAPE SEQUENCE](https://escape-sequence.pages.dev/) 只觀察，不複製 bundle。

## 元件和介面
Vite 載入固定版本 Three.js；Canvas 畫系統等寬字到 atlas。SceneFixture 固定 seed、相機路徑、光源，產生樹（初始 256 個 glyph）、水面和行走人偶。以同一輸入 `render(scene,camera,mode)` 切換 A：render target 降採樣亮度選字；B：每物件一組 instanced quads，共用 atlas，instance 包 local xyz、glyphIndex、tint、alive。模型 transform 只套一次。碰撞 raycast 命中後轉 local，用半徑選格子；更新 alive 而不是重建整片 geometry。角色動畫用骨骼變換或小型局部 grid，不要求每個字獨立 draw call。

## 實施與決策
先完成 A 與可重播鏡頭，再做 B 的樹與傷痕；兩者都能測之後才加反射（半解析度、可關閉）。UI 顯示 mode、instance 數、draw calls 和 frame time。無 WebGL2 要明示不支援。字體、DPR、viewport、裝置、renderer、warmup 與取樣長度都要隨報告保存；不將軟體渲染跑分代表硬體。

AC-1：兩組用同一份局部傷痕，A 在降採樣前套遮罩。B 用離屏 glyph-ID pass，在 0°、45°、90° 與回到原點讀回可見鄰格中心，和 projection × view × model × local 比較（固定 DPR，≤1 px）；被砍格不可出現。移動人偶亦測，不能只比 cell ID。此修正來自 Opus 5.5 技術審查。AC-2：同一 1280×720 場景暖機 5 秒，各記錄 30 秒 p50/p95 frame time 和三個視角截圖；目標機 B 的 p95 預算 33 ms，超出先降反射解析度或 instance 密度，報告變動而非刪除慢幀。只在視覺穩定且達預算時替換首關 Canvas renderer。此案目前是設計，無 benchmark 成績。
