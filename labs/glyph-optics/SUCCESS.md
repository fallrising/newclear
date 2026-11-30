---
project: labs/glyph-optics
purpose: 字元光學台：WebGL 局部 grid 與後處理比較
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2026-11-30
source_commit: 99e5e7cd6d861f950c59c55686d1a4a2edada675
---

## 主線與範圍

依 [SDD](SDD.md) 實作 Three r170 局部材質及螢幕空間對照。驗收固定 16×16 UV0、DPR 1、離屏 ID 與 720p 幀間隔。

## 驗收條件

| ID | 驗收 | 狀態 | 證據 |
|---|---|---|---|
| AC-1 | Given 相同傷痕 When 改變鏡位與人偶位置 Then 格中心誤差 ≤1 framebuffer px 且砍格不可見 | passed | [50 筆像素量測](evidence/verification.json)，最大誤差 0.410 px 以下；每個砍格剩餘 0 個同 ID 像素，完整標記的正常畫面未變。 |
| AC-2 | Given 1280×720 When 同機量測兩條路徑 Then 產生幀間隔報告並比對桌機 p95 ≤33 ms | passed | [Radeon 780M、Edge headless / D3D11](evidence/benchmark-gpu-headless.json)，兩模式 p95 均為 21.8 ms。[軟渲染報告](evidence/benchmark.json)及[較早全解析結果](evidence/benchmark-full-resolution.json)。 |
| AC-3 | Given 獨立 demo 與公開模組 When 宿主建立及釋放兩輪 Then GPU 資源回到基準並提供材質對照 | passed | [採用與截圖](README.md)、[兩輪 GPU 計數與材質開關 PNG 像素差](evidence/verification.json)。 |

## 現況與缺口

Three.js r170、Vite 及 Chromium WebGL2 已實跑。Opus 5.5 以 SDD 與實際截圖複審後要求檢查木材開關是否改到人偶的炭火。三組 PNG 逐像素對比均確認選定材質以外的差異為零；水面近拍已移到橋前反光區。Windows headless Edge 已在 Radeon 780M 實測；量測範圍為固定場景的 RAF 幀間隔。

## 啟動與驗證

在本目錄依 [README](README.md) 安裝依賴、啟動及執行自動測試。桌機使用有視窗模式執行基準測試並保留 GPU 名稱與 p95 報告。

## 可用版本

尚未建立 release。
