# 採木後的斧削木片

兩版沿用枯樹原有的採木狀態。玩家採木後，斧痕和樹樁保留，候選版在樹樁東南側加上木片。兩張比較圖的左側均為基線，右側為候選；上排每幅 480 × 270，下排將原圖 160 × 90 的同一區域放大三倍。

| 試作 | 採木後與基線相異的像素 | 點塔後與基線相異的像素 | 審閱結果 |
|---|---:|---:|---|
| [六片聚攏](cluster.png) | 320 | 323 | Opus 與 Neon 都看出數片合成枝條般的輪廓，難以辨認是斧削木片。 |
| [三片分開](separate.png) | 157 | 152 | Opus 指出兩片融入淺色路面，草地上孤立的一片反而像可撿物。 |

使用相同 1280 × 720 視窗、seed 7、時間 12、DPR 1、關閉 HUD，在 Chromium 158 與 SwiftShader 上以方向鍵及 E 採木、鋪板、到塔及重置。開場、站在枯樹旁但尚未採木，以及重置後，兩個候選與基線的 RGB 像素差異均為零。

## 重拍

從倉庫根目錄執行。設定 CHROME 為 Chromium 執行檔。補丁均對應同一個基線，兩個候選各自套用一次。

```sh
npm ci --prefix labs/glyph-optics
run=$(mktemp -d)
root=$PWD
lab=labs/glyph-crossing
for variant in original cluster separate; do
  mkdir "$run/$variant"
  git archive d8d7e3c8fb8ee26d755131bffe500ac6e0fc2b91 "$lab" | tar -x -C "$run/$variant"
done
for variant in cluster separate; do
  (cd "$run/$variant" && git apply --unidiff-zero "$root/$lab/evidence/woodchips/$variant.patch") || exit 1
  node "$lab/experiments/verify-woodchips.cjs" "$run/original/$lab/index.html" \
    "$run/$variant/$lab/index.html" "$run/$variant-shots" || exit 1
done
```

**最終選擇：保留裸樹樁。** Neon 在三片版看見一片像小石子的扁三角，另兩片在路面上不明顯。兩位評審對孤立木片是否像可撿物有不同判斷，但均認為正常鏡位下沒有更清楚地傳達採木結果。真人初見與美術簽核仍待驗。
