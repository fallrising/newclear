# B｜字元光學台：供渡口採用的材質包

**交給渲染 agent。** 只寫 `labs/glyph-optics/`，獨立分支與 PR。不做正式第一關、HUD、網路或修改 A 的遊戲。交付可獨立跑的 Vite/Three.js/WebGL2 對照頁，以及不綁遊戲迴圈的 ES module。用 [Cinderwatch](https://github.com/kevintngo/cinderwatch/tree/6640b81286df8b1fd2e5a745b48211c4a9323f83) 看冷暖焦點、輪廓、後處理；[Ansenjeo](https://x.com/Ansenjeo/status/2111682695025557953) 看 grid 跟物件而非螢幕的差異。不要模仿整張畫面的噪點密度。

## 接口與 fixture
輸出 `createGlyphKit({THREE,seed})` → `{makeSurface(kind),setTime(seconds),setScar(material,mask),setWarmLight(light),makeIdMaterial(material),dispose()}`；kind = wood/water/ember。回傳 Three.Material，由呼叫端套到 mesh；kit 管理自己建立的 atlas、材質與 texture，不接管 renderer、resize 或 RAF；dispose 可重複呼叫。宿主注入 THREE；先以 r170 驗收，交付 import 範例及相容版本。格座標 x/y 對應 3D X/Z、Y 向上。自建一棵 256 glyph 樹、一段橋板、一面水和移動人偶作 fixture，不等 A 的場景或 C 的協定。系統字型 runtime 烘 atlas，不散布字型檔。

依 Opus 5.5 審查收斂：本次供 A 採用的路徑是局部材質，mesh 須提供 local position/normal 與無重疊的 UV0；fixture 固定切成 16×16 UV 格。mask 是依 UV 格索引的 Uint8Array（0 完整、1 移除），light 含世界座標 position、線性色 color 與 intensity。ID 材質輸出同一 UV cell ID 並遵守同一遮罩；AC-1 只驗 B 局部路徑，demo 和測試不得用私有替身。instance quads 僅為之後的效能候選，不是本版 API。

## 實驗步驟
同 seed、固定光照與相機軌跡比較 (a) 常規幾何 → render target → 全螢幕降採樣選字，(b) 物件局部材質，由 UV 格決定 glyphIndex、tint，以 mask 決定是否移除。兩模式先套同一傷痕遮罩。用局部亮紋而不是滿屏字來保留木材輪廓；水先做低成本暖色反射近似，再評估半解析反射。WebGL2 缺失顯示未支援，不以 2D 替身通過。

## 驗收與交接
- AC-1：固定 DPR，0/45/90/回到 0 度及人偶移動時取離屏 ID pass。未遮擋且非輪廓的測試標記，中心對 projection×view×model×local 的誤差 ≤1 framebuffer px；被砍格不可見。存 ID 與正常畫面，不能只看陣列不變。
- AC-2：1280×720、同一硬體與 DPR、每組暖機 5 秒再取 30 秒的 frame interval p50/p95、draw calls、instances；記下 GPU、renderer、是否軟體渲染。目標桌機 p95 ≤33 ms；超出先降反射與密度，保留失敗數據。不將 headless 軟渲染推論為真機表現。
- AC-3：交付獨立 demo、安裝／啟動／測試命令、三種材質同鏡位開關截圖、授權清單與 API 範例；驗證兩次建立、dispose 後不繼續新增 GPU 資源。先讓 A 在自己的 PR 選擇性採用，不在本案跨目錄整合。材質好壞以遊戲距離可讀、近看是符號為準。
