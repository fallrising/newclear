# Gemini DemoLab：研究、設計與視覺化技能 lab

> 文檔檔位：未分級。固定來源與離線使用入口；驗收狀態見 [SUCCESS](SUCCESS.md)，設計範圍見 [SDD](SDD.md)。

這裡收錄 [google-gemini/demolab](https://github.com/google-gemini/demolab) 的 **4 個 skill 與完整配套原碼**，供後續開發按需讀取或複製到目標專案。
固定版本為 [`19edd061dae1c4d792928177b7b8a16f0de8e7b6`](https://github.com/google-gemini/demolab/commit/19edd061dae1c4d792928177b7b8a16f0de8e7b6)，收錄於 2026-12-28；共 22 檔。
英文原檔保留在 `vendor/demolab/`，繁中導覽寫在本層；來源與更新方式見 [UPSTREAM](UPSTREAM.md)。

Skill 是給 coding agent 的可重用工作指引；實際能力來自宿主的搜尋、瀏覽、編輯、模型與執行工具。
把本 lab 放進 GitHub 後，不會自動安裝到手機 ChatGPT、Codex 或其他 agent，也不會自己啟動研究或生圖。

## 有什麼，什麼時候用

| Skill／原檔 | 適合任務 | 預期產出 | 需要的能力 |
| --- | --- | --- | --- |
| [`deep-research`](vendor/demolab/skills/deep-research/SKILL.md) | 技術方案比較、專案研究、跨來源調查 | 有一手引用、結論與未解問題的研究報告 | 搜尋與網頁讀取；subagent 可加速，沒有時可分軌順序研究 |
| [`gemini-frontend-design`](vendor/demolab/skills/gemini-frontend-design/SKILL.md) | dashboard、知識入口、產品頁、web app 改版 | 符合既有框架的前端實作、桌面與手機檢視 | 檔案編輯、前端 runtime；瀏覽器驗收；圖片生成是可選能力 |
| [`research-visuals`](vendor/demolab/skills/research-visuals/SKILL.md) | 把已核實的研究轉成圖表、系統圖、示意圖 | 原生表格、HTML/SVG、PNG、Markdown 與 HTML 報告 | 精確資料用程式繪圖；需點陣插圖時才使用圖片工具或 Gemini API |
| [`nano-banana-parallax`](vendor/demolab/skills/nano-banana-parallax/SKILL.md) | 有故事、場景與景深的捲動網站 | 多層圖片、2.5D 網站、Playwright 截圖與對比檢查 | Node.js、圖片處理與瀏覽器；完整生成流程另需 Gemini 圖片 API |

建議先從 **deep-research → research-visuals** 開始：研究結論有證據後，再挑需要的圖。
要把結果做成可操作的網頁時加入 `gemini-frontend-design`；需要沉浸式敘事時再選 `nano-banana-parallax`。
四個技能沒有自動串接引擎，順序由你的 prompt 與 agent 負責。

## 先驗證這份快照

在 repo 根目錄執行：

```bash
python3 labs/gemini-demolab/scripts/verify_snapshot.py
make -C labs/gemini-demolab check
```

第一條只需 Python 3.10+，核對原檔、授權、技能入口與來源 manifest。
完整 `make check` 另需 Node.js 22+ 、Bash 與 Make，會做上游 Python／JavaScript 語法檢查和污染負例。
這些檢查使用本地檔案，不安裝 npm 套件、不使用 API key，也不執行生圖腳本。
詳細實跑結果與未驗項目見 [驗證紀錄](docs/evidence/README.md)。

## 如何使用

### 方式一：這次直接讀檔

對能讀取這份 repository 的 agent 下指令即可；不需先安裝其他 CLI：

```text
先讀 labs/gemini-demolab/README.md，再讀
labs/gemini-demolab/vendor/demolab/skills/deep-research/SKILL.md。
以這份固定版技能研究我接下來指定的主題，使用繁體中文。
先列研究範圍與預計來源，遵守當前專案的工具權限與交付規則。
```

技能內的 `{skill_dir}` 是該技能資料夾；不是 repo 根目錄。
本地引用的 `scripts/` 與 `references/` 要跟著讀，不能只把 `SKILL.md` 的文字貼走。

### 方式二：離線複製到目標專案（建議）

先選要啟用技能的專案與宿主目錄。這只複製單一技能，並隨附授權及固定來源紀錄。

| 宿主 | `SKILL_HOME` | 載入後如何明確選用 |
| --- | --- | --- |
| Codex CLI／IDE | `.agents/skills` | `/skills` 確認清單，再用 `$deep-research` 等名稱 |
| Claude Code | `.claude/skills` | `/deep-research`、`/gemini-frontend-design` 等 |
| Gemini CLI | `.gemini/skills` | 查看技能清單，提示「使用 deep-research」；也支援 `.agents/skills` alias |
| Cursor 或其他宿主 | 先查該版本的官方載入方式 | 可先採方式一讀本地原檔；本 lab 未實跑 Cursor 安裝 |

在 Bash／zsh 設定四個變數，將路徑換成你電腦上的位置：

```bash
DEMOLAB_LAB="/absolute/path/to/newclear/labs/gemini-demolab"
TARGET_PROJECT="/absolute/path/to/target-project"
SKILL_HOME=".agents/skills"
SKILL="deep-research"
```

接著執行以下區塊。`SKILL` 可換成上表任一技能；來源與目的地全程使用引號，支援路徑有空白。
已存在的同名技能（包括 symlink）會報錯，先自行比較版本再決定如何更新。

<!-- offline-copy:start -->
```bash
(
  set -eu
  : "${DEMOLAB_LAB:?Set DEMOLAB_LAB}"
  : "${TARGET_PROJECT:?Set TARGET_PROJECT}"
  : "${SKILL_HOME:?Set SKILL_HOME}"
  : "${SKILL:?Set SKILL}"
  case "$SKILL" in
    deep-research|gemini-frontend-design|research-visuals|nano-banana-parallax) ;;
    *) printf 'Unknown skill: %s\n' "$SKILL" >&2; exit 1 ;;
  esac
  python3 "$DEMOLAB_LAB/scripts/verify_snapshot.py"
  source_dir="$DEMOLAB_LAB/vendor/demolab/skills/$SKILL"
  destination="$TARGET_PROJECT/$SKILL_HOME/$SKILL"
  if [ -e "$destination" ] || [ -L "$destination" ]; then
    printf 'Already exists: %s\n' "$destination" >&2
    exit 1
  fi
  mkdir -p "$(dirname "$destination")"
  cp -R "$source_dir" "$destination"
  cp "$DEMOLAB_LAB/vendor/demolab/LICENSE" "$destination/LICENSE"
  cp "$DEMOLAB_LAB/upstream.lock.json" "$destination/DEMOLAB-UPSTREAM.lock.json"
  printf 'Copied %s to %s\n' "$SKILL" "$destination"
)
```
<!-- offline-copy:end -->

請在**目標專案**開啟新的 agent session，確認清單出現該技能；若未出現，重新載入／重啟宿主並查看其文件。
本次測的是實際檔案複製與內容保留，未以各宿主的真模型 session 驗證自動發現或產出品質。

安裝路徑依據：[Codex](https://learn.chatgpt.com/docs/build-skills)、[Claude Code](https://code.claude.com/docs/en/skills)、[Gemini CLI](https://geminicli.com/docs/cli/skills/)；查核日期 2026-12-28。

### 方式三：使用 skills CLI 選擇性安裝

若已有 Node.js 22.20+，也可以在目標專案執行正式 CLI：

```bash
cd "$TARGET_PROJECT"
npx skills add "$DEMOLAB_LAB/vendor/demolab" --list
npx skills add "$DEMOLAB_LAB/vendor/demolab" \
  --skill deep-research --agent codex --copy
```

來源必須指向本 lab 的 **`vendor/demolab`**，不要指向 newclear 根目錄。
上面固定的是技能來源；`npx` 仍可能下載 CLI 並連網，本次未執行此安裝途徑。
選擇單技能安裝後，仍應保留隨分發的 Apache-2.0 授權與來源紀錄；方式二已包含這一步。
選項依據：[Vercel skills commands](https://github.com/vercel-labs/skills/blob/main/docs/commands.md)。

上游 README 另有 Claude／Cursor／Codex 的 marketplace 安裝指令，會從上游取得版本；
它們不保證使用本 lab 的 pin，故日常重現以本地快照為準。

## 可以直接複製的任務 prompt

### 研究一個新專案

```text
使用 deep-research，調查這個公開 repository 解決的問題、核心架構、
可借用的設計、限制，以及最小可重現實驗。
優先查官方 README、原碼、設計文件與 issues，記錄來源版本。
最多三條研究分工，每條最多八次搜尋或工具步驟。
以繁體中文交付，逐一區分已驗證事實、推論與未解問題。
```

### 把研究做成可讀的視覺報告

```text
先使用 deep-research 完成研究並核對數據，再使用 research-visuals。
只為最需要圖解的兩個結論畫圖；精確數據使用 HTML/SVG，表格保持 Markdown。
這次採 code 路徑，輸出 report.md、可離線開啟的 report.html 及 visuals/。
保留來源引用；資料不足的地方標記缺口，不補造數字。
```

### 做一個有實際功能的 dashboard

```text
使用 gemini-frontend-design，依現有專案框架與設計 tokens 製作研究儀表板。
第一屏直接顯示內容、篩選與詳情，使用繁體中文。
所有控制項要有實際行為，處理載入、空資料與錯誤狀態。
驗證桌面與 390×844 手機畫面、鍵盤操作及 reduced motion。
用目前已提供的公開資料，完成本地預覽與驗證紀錄。
```

### 規劃一個視差故事網站

```text
使用 nano-banana-parallax，為這個主題規劃有景深的捲動故事網站。
先列每幕的鏡頭、視線留白、背景／中景／前景及轉場，估算圖片張數。
先以自有素材製作一幕本地試驗，確認行動裝置、reduced motion 與 QA hooks。
若需要雲端生圖，先列所選模型、輸入素材、預計呼叫與重試上限，等我確認預算。
```

## 有腳本的技能怎麼跑

### research-visuals

[`nb3.py`](vendor/demolab/skills/research-visuals/scripts/nb3.py) 使用 Python 3.10+ 標準函式庫。
`--help` 可本地查看；真正生成另需環境中的 `GEMINI_API_KEY`：

```bash
python3 "$DEMOLAB_LAB/vendor/demolab/skills/research-visuals/scripts/nb3.py" --help
```

支援 `generate`、`transparent`、`svg`、`restyle`、`upscale`。有 key 且已確認用量後，範例為：

```bash
python3 "$DEMOLAB_LAB/vendor/demolab/skills/research-visuals/scripts/nb3.py" transparent \
  --prompt "An isolated ceramic teapot, no text, transparent background" \
  --ratio 3:2 --size 2K --out ./work/teapot.png
```

這一段會呼叫雲端模型，並可能覆寫 `--out` 指定檔案；本次未執行。
固定腳本使用 `gemini-nano-banana-3`、Interactions API 與 `Api-Revision: 2026-05-20`；
這是已收錄程式的契約，不代表你的帳戶已開通該模型或本次驗證過服務可用性。
沒有圖片工具或 key 時，原技能提供 HTML/SVG 的 code 路徑。

### nano-banana-parallax

先將整份 vendor 複製到新的工作目錄，在工作副本安裝依賴，保留 lab 快照乾淨：

```bash
DEMOLAB_RUN="$(mktemp -d)"
cp -R "$DEMOLAB_LAB/vendor/demolab" "$DEMOLAB_RUN/demolab"
cd "$DEMOLAB_RUN/demolab/skills/nano-banana-parallax/scripts"
npm ci
npx playwright install chromium
node layer_pipeline.mjs --help
node qa_capture.mjs --help
```

以上安裝命令需要網路，本次未執行。上游要求 Node.js 22+；lockfile 解析到
`@google/genai` 3.8.0、`sharp` 0.35.6、`playwright` 1.65.2，使用 `npm ci` 保持鎖定結果。

| 腳本／子命令 | 作用 | 外部需求 |
| --- | --- | --- |
| `layer_pipeline.mjs generate` | Gemini 產生背景或透明圖層 | `GEMINI_API_KEY` 或 `GOOGLE_API_KEY`；雲端 API |
| `export-base`／`clean-rgba`／`inspect-alpha` | 本地轉檔、RGBA 清理、透明邊界量測 | 已安裝的 Node 相依套件；不需生成 key |
| `check-contrast` | 對截圖及文字區域做像素對比檢查 | 本地圖片與文字框資料 |
| `qa_capture.mjs` | 開啟 preview、擷取多尺寸截圖與報告 | Playwright Chromium；可讀取的網站 |

`generate` 預設模型同為 `gemini-nano-banana-3`，可用 `--model` 或 `GEMINI_IMAGE_MODEL` 覆蓋；不同模型未必支援相同透明圖或 Interactions 契約。
QA 需要網站實作 `?p=`、`?screenshot=1`、`?reducedMotion=1` 及 `#screenshot-ready`，可另提供 `window.__QA_TEXT_BOXES__`。
原工具自動檢查兩個桌面 viewport 的對比，手機截圖供人工檢視；這不能直接等同完整 WCAG 驗收。
網站工程與命令細節見原 [SKILL](vendor/demolab/skills/nano-banana-parallax/SKILL.md) 及 [prompt recipes](vendor/demolab/skills/nano-banana-parallax/references/prompt-recipes.md)。

## 使用邊界與費用

- Markdown 技能本身不需要 Gemini key；搜尋與 coding 仍使用所選 agent 的工具和額度。
- 兩支生圖 helper 會送出 prompt 及指定參考圖片，最多四次嘗試；先定義用量上限，timeout 重試不代表免費。
- key 由本機環境提供，不放進 repo、README、靜態網站或前端 bundle。私人資料先在原處去敏再作研究或圖片輸入。
- QA 瀏覽器會執行指定頁面的程式；使用自己的本地 preview。上游 research-visuals 的 Chrome 範例帶 `--no-sandbox`，本 lab 沒有執行該範例，實際啟動參數依宿主隔離能力決定。
- 技能提供的評測偏好率是上游自述，本 lab 沒有重現；技能語法可攜不代表各模型輸出品質相同。

## 目錄與維護

| 路徑 | 用途 |
| --- | --- |
| `vendor/demolab/` | 完整上游檔案，含 Apache-2.0 LICENSE、skill 配套與 plugin metadata |
| [upstream.lock.json](upstream.lock.json) | 完整 SHA、tree、逐檔大小／mode／Git blob／SHA256 |
| [UPSTREAM.md](UPSTREAM.md) | 授權、來源與更新／回退步驟 |
| [scripts/verify_snapshot.py](scripts/verify_snapshot.py) | 唯讀離線核對入口 |
| [SUCCESS.md](SUCCESS.md) | AC、目前驗證範圍及缺口 |
| [docs/tasks/BOARD.md](docs/tasks/BOARD.md) | 任務認領與後續交接 |
| [docs/evidence/README.md](docs/evidence/README.md) | 真實命令、CI、審查與未驗事項 |

上游採 [Apache-2.0](vendor/demolab/LICENSE)；本層新增文件與驗證程式沿用 repo 根 MIT。
上游沒有 NOTICE 檔，沒有另外冒充上游建立 NOTICE。上游亦明示這不是 Google 正式支援的產品。
