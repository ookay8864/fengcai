# 蜂采 修改地圖（先讀這份，約 3 分鐘）

這份是「要改什麼，就只讀哪幾個檔案」的速查。`CLAUDE.md` 很大（70 KB 以上），只在需要查「為什麼這樣決定」時才用搜尋去找，不要整份讀。

## 工作規則
- 檔案都攤平在根目錄，ES modules。改完直接寫進這個資料夾，不要叫使用者手動換檔。
- Claude 不 commit、不 push。使用者自己在 GitHub Desktop：Summary 打版本號 → Commit to main → Push origin。
- 上傳清單只列檔名，不解釋。
- 每次改動都升版本號（見最下面的清單），並在 `README.md` 最上面加一段「## v0.x.x 修改」。
- 設計上有新想法時，先說「我的理解＋建議」，使用者確認再做。

## 要改什麼 → 讀哪些檔案
| 要改的事 | 讀這些 |
|---|---|
| 發朋友圈的圖（樣式、效果、文字、草稿） | `share.js`（大，先搜尋函式名）、`app.css` 最後面 |
| 發朋友圈的「從記錄挑」「做短片」選擇畫面 | `pick.js`（小，整份讀；月曆是 `calHTML`、`dayCounts`）＋ `share.js` 搜尋 `v0.65.0` |
| 作品集（時間軸、疊牌、放大檢視） | `share.js` 搜尋 `drawWorks`、`works.js`（只管存取） |
| 草稿（離開再回來） | `share.js` 搜尋 `draftSave`、`works.js` 最後面 |
| 旅行一鍵短片 | `video.js`、`adult.js` 搜尋 `videoView` |
| 例行相簿、紀錄短片 | `adult.js` 搜尋 `rtAlbum`、`growth.js` |
| 設定頁 | `adult.js` 搜尋 `async function settings` |
| 底部分頁 | `adult.js` 搜尋 `drawTabs`、`tabOK` |
| 儲存、備份 | `store.js` |
| 孩子、夥伴 | `kids.js`、`kid.js`、`buddies.js` |
| 顏色、字、圖示 | `theme.css`、`logo.svg`、`icons.svg` |

發朋友圈的入口在 `adult.js` 的 `shareView()`（底部分頁）和 `openShareFor()`（打卡內頁、旅行頁），兩處都只是 `mountShare(...)`。

## 資料從哪裡來
- 旅行：`store.listTrips()` 裡 `!isDaily(t)` 的，每趟 `store.listCheckins(tripId)`，每個打卡 `store.listMedia(checkinId)`。
- 日常：`isDaily(t)` 的旅行（`daily-年-月`）。
- 小孩：打卡 `isKid(c)`，孩子名單 `kids.js` 的 `getKids()`。
- 例行：打卡的 `c.rt` 等於 `routines.js` 裡某個例行的 id。
- 這些的照片挑選邏輯集中在 `pick.js` 的 `collectPick(sel)`；要加新來源只改這一個函式和 `sourcesOn()`。

## 英文版準備
- 新寫的畫面，字都集中在檔案最上面的一張表：`pick.js` 的 `TXT`、`share.js` 的 `MT`。做英文版時這兩張表直接換成英文就好。
- 舊畫面的字還散在各檔裡（`adult.js`、`share.js` 其他地方、`kid.js`），沒有集中。
- 建議做法：英文版時新建 `i18n.js`（`t('key')`），按「發朋友圈 → 設定 → 打卡 → 孩子」的順序一個畫面一個畫面搬，每搬完一個就能上線測，不用一次改完。
- 句子庫（文案）在 `share.js` 的文案區，英文版需要另外一套英文句子。

## 版本號要改的地方
`config.js` 的 version、`index.html` 三處 `?v=`、`kid.html` 三處 `?v=`、`adult.js` 裡 `share.js?v=` 的 import、`share.js` 裡 `works.js?v=` 和 `pick.js?v=` 的 import、`store.js` 裡 `works.js?v=` 的 import、`README.md` 標題和新段落、`share.js` 和 `works.js`、`pick.js` 檔頭註解。用 `grep -c` 確認每個檔的次數對得上。

## 測試方法（雲端）
Playwright chromium，390×844，`python3 -m http.server` 開資料夾；種資料用 `t2.py` 的 `SEED`；網址加 `?back=1`，`localStorage fc-kidMode='off'`。浮動的上下列會擋住 Playwright 的點擊，用 JS `.click()`。沒測過的是真正的 iPhone Safari（觸控手勢、實際視窗高度、效能）。

## 目前做到哪、還沒做
- 做到：發朋友圈（圖、作品集、草稿、從記錄挑、做短片）。短片：旅行＝跳到現有的一鍵短片；日常、小孩、例行＝選好哪幾天後開紀錄短片面板（`adult.js` 的 `rangeVideo` → `growthSheet`，短片本體在 `growth.js`）。
- 下一步：看使用後的回饋。
- 擱置：App 名字改「風采」（網址和 repo 維持 fengcai）、全部／旅行月曆格放精選照片、AI 文案或真正的卡通化（要付費服務和後端）。


## v0.68.0
- pick.js：旅行最近 3 趟＋依年份、例行三欄、`vlogGet/vlogAdd/vlogText`（localStorage `fc-vlog`，最多 30 筆）、`mountPicker().set(entry)`。
- adult.js `growthSheet`：`ex` 集合（點掉的照片）、片頭片尾欄位；growth.js 吃 `intro1/intro2/outro/outroText/dates`。
- share.js：做短片頁最下面「做過的短片」。旅行一鍵影片（video.js）片頭片尾尚未改。


## v0.69.0
- share.js：做短片頁頂端「手機相簿｜從記錄」（`#shrvalb` 檔案輸入 → `ctx.albumVideo(files)`）。adult.js `albumVideo` 用 `growthSheet` 的 key `range-album`（隱藏次數、預設片尾＝無）。做過的短片紀錄 src='album' 點了只提示重選。


## v0.70.0
- adult.js `kidBuddies(cs,t0,t1)` 取小夥伴；growth.js 吃 `info.buddies`（svg 或 emoji）、`outroText` 在預設片尾下方加一句。growthSheet 的 `<details class="gs-more">` 收納次要設定。


## v0.71.0
- app.css 最後一段：`.shr-h1`（固定標題）、`.shr-h1 + #shr .shr-mode`（切換貼在標題列右邊，只在整頁版本，彈出版不套用）、`.shr-stick{top:46px}`、`#shrvgo` sticky bottom。


## v0.72.0
- 彈窗鎖背景：adult.js `sheet` 的 touchmove 攔截＋css overscroll-behavior。發朋友圈↔地圖短片：`#video/<id>?from=share`、sessionStorage `fc-sharevid`（30 分鐘內回來自動回到做短片並 `pkVid.set`）。


## v0.73.0
- pick.js：新增來源 `all`（預設，合併所有打卡）、`recentDays(sel)`、旅行捷徑 `quickTrips`、旅行期間 `.trp`。`pickMedia(m, c)` 多帶打卡參數。「只看」用 `<select data-pflt>`。
- 下一步（v0.74.0）：選好日子且有 3 個以上不同位置時，出現「加地圖」，一段日子也能做地圖短片（video.js 要能吃日期範圍）。


## v0.74.0
- share.js：`#shrvid` 變成「挑照片」畫面（mode 名稱仍是 vid）；`#shrpb` 底部兩顆按鈕；手機相簿照片先存在 `albFiles`，按「做成圖」才進做圖、按「做成短片」才進短片面板。做圖的 `modeSet('img')`。
- pick.js：列表為主（`recentHTML`）、旅行列 `data-prt`（sel.tripSel）、月曆收在 `<details class=pk-caldet>`、`count()` 的 info 多了 places、tripSel。
- 下一步：加地圖（3 個以上不同位置）。


## v0.75.0 發朋友圈外框
- share.js：`.shr` 內 `#shrtopb`（作品集 `#shrwk2`）、`#shred`（編輯區，含 `.ed-top`：`#shredx` ×、`#shredsv` 存起來＝點 `#shrgo`）、`#shrvid`（挑照片）。`modeSet('vid'|'img')`：img 時 `#shred` 是 fixed 滿版；`lockSync()` 管 body.noscroll；`ctx.close` 有給就關面板，否則回挑照片。
- adult.js：`openShareFor` 傳 `close`；`growthSheet` 與結果畫面開頭 `.gs-top`（`#gsx`、`#gsgo2`）；app.css 末段 v0.75.0 區塊（`.sheet.gsheet:has(.gs-top)` 滿版）。


## v0.76.0 做成圖視窗細節
- share.js：`modeSet(m, pop)` 在頁面模式（非面板）進 img 時 `history.pushState({fcEd:1})`，返回手勢走 `onPop` → `modeSet('vid', true)`；× 在有 fcEd 時 `history.back()`。
- 選取記憶：`sessionStorage 'fc-pksel'`（pkVid onChange 寫入，進頁時 30 分鐘內且沒帶照片就 `pkVid.set`）。
- 預覽縮小：`#shred` scroll 事件，停 140ms 後加 `.mini` 到 `#shrstick`（`--pvh:11vh`），並用加 class 之前的 scrollTop 扣掉高度差；scrollTop≤4 或點 `#shrpv` 恢復。
- 收藏：`#shrfavdd` ▾ 開 `#shrfavl`（在 `.shr-stick` 裡，absolute）；`#shrfavs` 舊的一排永遠 hidden。
- 存好後 `#shrafter`（`data-af` = vid/pick/stay），只在頁面模式且 pkVid 存在時出現。


## v0.77.0 主題句庫
- lines.js：`THEMES`（key → name/alias/daily/poem/family/funny）、`GENERIC`（{k} 通用句型）、`themeOf(kw)`、`themeLines(kw,type)`、`THEME_CHIPS`。加主題只要在 THEMES 加一項。
- share.js：`S.kw`；`nextLine()` 有 `S.kw` 時先抽主題句（佇列 key `k:<主題>:<type>…`）；`#shrkw` 輸入、`#shrkws` 主題 chips、`kwGo()`。
- adult.js：`growthSheet` 的 `#gkw`（主題）、`#gkt`（語氣）→ `gpick()` 把一句放進 `#got`。


## v0.78.0 短片的照片效果
- share.js：`export fxPhoto(blob, fx, lum, max=1800)`（decode → toonize → lumAdj → JPEG blob），給短片用。
- adult.js：`growthSheet` 的 `#gfx`（`data-gfx` none/film）、`#glum`；縮圖用 CSS 變數 `--gf` 先預覽；`#ggo` 在 `makeGrowthVideo` 前逐張 `fxPhoto` 換掉 blob（growth.js 沒改）。


## v0.79.0 作品集改版
- share.js：`wkTab`（img／vid）；`drawWorks()` 在 img 分頁把 `store.listTrips()` 裡有 `pcCache.buf` 的旅行當成 `style:'tripcard'`、`id:'pc:<tripId>'` 的項目併進 `list`（不進 `wkShown`，不能刪）；點 `pc:` 開 `goTo('card/<id>')`。vid 分頁用 `vlogGet()`＋`vlogText()` 列文字。


## v0.80.0 做成圖三分頁
- share.js：`#shred` 內容分成 `.ed-pane[data-pane=0|1|2]`（照片／樣式／文字），`setTab(n)`、`#shrtabs`（`data-tab`）在 `.shr-stick` 裡，預覽固定。`modeSet('img')` 會 `setTab(0)`。
- `#shrnav.ed-nav` 在 `.shr-ed` 最底（sticky）：`#shrnext` 圓形箭頭（tab 0/1）、`#shrfoot` 內含 `#shrgo`（tab 2）。
- `#shrrecgo/#shrrecbk/#shrfavadd/#shrfavdd` 在 `.shr-pvc`（預覽角落，`.pvc-b`），`#shrfavl` 下拉在 `.shr-pvw` 內；`.shr-stick.mini` 時角落按鈕隱藏。`#shrwk` 作品集移到 `.ed-top`。
- `#shredsv` 文字改「✓ 完成」（實心）；`kwVis()` 控制 `#shrkws` 顯示（聚焦或已有主題）。
- 下一步預定：樣式改成「版式｜背景｜外框」疊加（卡通可愛、造型卡併入）；內部 style key `cartoon`/`shape` 要保留讓舊作品能開。

- v0.80.1：`#shrafter.ed-after` 改成全螢幕遮罩＋中間 `.ed-card`；點遮罩本身（`t.id==='shrafter'`）或 `.ed-cx` 關閉；`data-af` = vid / pick / wk（openWorks）/ stay。

## v0.81.0 做成圖直接進入、短片入口
- share.js：頁面模式一進來就 `modeSet('img')`；沒照片時 `showEmpty()` 畫兩個大按鈕（`#shrpk2` 從記錄、`.shr-eb input` 從相簿）。
- `goVideo()`：把編輯照片（先選的、再其餘，最多 60）包成 File（lastModified 依序）；SHEET 模式直接 `ctx.albumVideo`，頁面模式放進 `albFiles`、`albBrought=true`，`modeSet('vid')`。`#shrmkv2` 在 `.ed-nav` 左邊。
- 做短片頁（`#shrvid`）：`.shr-h1` 文字改「做成短片」，`#shrbk2` 回做成圖；歷史用 `{fcVid:1}`，返回手勢 `onPop` → `modeSet('img', true)`。album 可追加（`#shrvalb2`）。拿掉 `#shrmkimg`。
- `#shrnew` 只剩內部用（CSS 隱藏）；`data-af='new'` → `newWork()`。草稿有 `workId`（存過）就丟掉不恢復。
- `.shr-pvc`：右上 `.pvc-split`（`#shrfavadd`＋`#shrfavdd`），`.shr-pvc2` 右下（`#shrrecbk`＋`#shrrecgo`）；收藏清單第一列 `[data-favtoggle]`。

## v0.82.0 短片直達、作品集標題
- share.js：`openAlbVideo(fs)` 把照片包成 File（lastModified 依序，基準 `S.ts`），`ctx.albumVideo(files, {go, rec})`；`goVideo()` 有照片就直接開短片設定頁，沒照片才 `modeSet('vid')`。`vidBase`：短片頁「＋從記錄」時先記住原照片，開 `#shrpkv`，`pkClose()` / `#shrpkgo` 會回到短片頁。
- adult.js：`albumVideo(files, opt)` → `r.addMore`；`.gs-add`（`#gaddf` 相簿、`#gaddr` 記錄）；`GROWTH_MAX=30`；`#ggo` 做片時 `navigator.wakeLock`。相簿短片標題「我的短片」。`.sheet.gsheet{z-index:90}` 蓋過做成圖（z 61）；`.toast` z 100。
- `h1Set()`：作品集開著＝「作品集」，做短片頁＝「做成短片」，否則「發朋友圈」。× 用 `prevHash` 記錄上一頁，`history.back()`，否則回首頁。

## v0.83.0 短片照片條拖曳換順序
- adult.js `growthSheet`：`canMove = r.key==='range-album'`；`#gfilm` pointerdown 後 380ms 沒動就進 `drag='move'`（`.mv`），`mvTo(to)` 直接 splice `ph`、重排 DOM（`data-gi`）、並把 `ph[i].ts` 依新順序重新指派（讓依時間排序的地方也維持順序）。`pointercancel`/`pointerup` 收尾；一般快滑仍是 pan、點一下仍是 `ex` 切換。

## v0.84.0
- growth.js: videoInfo(blob), primeClip(blob); makeGrowthVideo 支援 kind:'video' 項目（start/len/vol/el），音訊 createMediaElementSource→gain→dest，音樂 duck 到 0.25
- adult.js: albumVideo 為 async；openClip(i) 片段面板；growth.js import 帶 ?v=0.84.0（growth.js 改動時要同步改）
- share.js normFiles 複製 f.__clip；app.css 檔尾 v0.84.0 區塊（.gwov .gs-clip .cp-row）

## v0.85.0
- adult.js openClip：#cps 改為 .cp-trk 軌道＋#cpb 方塊（pointer 拖曳）；growth.js：影片交叉淡化(FD=0.5)、vgs 每支影片原聲增益 0.3 秒淡入淡出；growth.js import 版本同步 0.85.0

## v0.86.0
- adult.js growthSheet：ph 項目 fresh 旗標→openClip(i, after) 佇列自動開；#ggo 開始時建 .gs-pgo 進度彈窗（pgSet），完成後 .gs-rvo 預覽彈窗（不再 openSheet 取代設定頁）；app.css 檔尾 v0.86.0 區塊（.gs-filmw sticky top:46px）

## v0.86.1
- openClip 按鈕字樣；fq 自動開 600ms 延遲＋try/catch；overlay 剛開 800ms 內忽略 backdrop click

## v0.87.0
- share.js：STYLES 去掉 cartoon（內部 style:'cartoon' 保留）；STYLE_NAME；drawOpts 造型卡面板含 SHP＋CBG 兩排；data-op cbg/shp 會切 S.style；WKF 去掉卡通，shape 篩選含 cartoon

## v0.88.0
- share.js：shPhotos() 把 1～4 張排進 shArch/shCloud/shLong（strip=疊直條）；shWin 補 3 張（GRID[3]）；usedCount/singleSel/drawHint/RECS 同步

## v0.89.0
- adult.js gpick 同步 outroT；預覽彈窗 .gs-vw/.gs-end（ended 事件）、#vsv.pulse；growth.js fitLines() 片尾換行、第幾張改右下角（textAlign right）

## v0.90.0
- growth.js：每張的日期改 `YYYY.MM.DD` 左下角（textAlign left, x=56, y=H-64, 50px）

## v0.91.0
- adult.js growthSheet：range-album 的 [data-gm] 變成 addRange(key,from,to)（collectPick src:'all'）／removeKey；ph 項目帶 rid/autoAdded/srcs；redrawFilm()；chooseDlg() 超過 GROWTH_MAX 勾選畫面；calPick(forAdd)；dotRange() 片頭日期；growth.js 片頭 fitLines、拿掉照片左下角日期

## v0.92.0
- adult.js rtAlbum：tlRow(items) 以天分組（dayGroups），沿用日常的 .dcard/.dc-phw/.dc-ph/.dtl markup，照片按鈕保留 data-rp；月曆跳到那天改找 .dcard


## v0.93.0
- adult.js allView：`dayPh`／`addDp(ts,m)` 每天挑一張縮圖＋張數；drawCal 有照片的格子加 `rtd rph` class、`<img>`、`.cpn` 張數；縮圖網址用 `dpu` 快取。
- adult.js 打卡詳細頁：`#csave` 用 navigator.share({files}) 存相簿。
- app.css 末尾：`.rtd.rph .chl`（旅行色帶移到下緣）、`.cd2 .cpn`。

## v0.93.1
- adult.js 旅行月曆 drawCal：移除誤加的 `dp = o && dayPh[k]`（dayPh 只在 allView 裡）。

## v0.94.0
- adult.js：`tripDateHTML(a,b)`（entryHTML 旅行列＋allView tripCard）；trips() 新增 `dayPh`／`dpu` 讓旅行月曆有縮圖；日常月曆 drawCal 改用 `.cd2`＋`.rtd.rph`（`calgrid c2`），圖例 `.lg-ph`。
- app.css 末尾：`.rtd.rph .chl`（8px 實心色帶）、`.tl-range`／`.tl-ln`、`.cd2 .cdot.ring`、`.lg-ph`。

## v0.94.1
- app.css `.rtd.rph .chl`：高 5px、顏色改淡（#FFD866／#F7B3C6／#99D6B7／#AFC0D6）。

## v0.94.2
- adult.js allView dayCard：`.dtl-row` 外面補 `<div class="dtl">`（圓點 ::before 的定位靠它）。

## v0.95.0
- adult.js：footBarHTML／bindFootBar／footPanelHTML／fillFoot／footVideo（取代 rtBarHTML／bindRtBar）；`footOf(sel,c)` 定義各切換的範圍；footSeg 不再畫三選一。
- allView：dcs 不再排除例行；dayCard 的 `.dtl-rt` 標籤；allView／trips／dailyView 在月曆後放 `#rtbarw`，drawCal 末尾呼叫 `fillFoot(sel,y,m)`；rtAlbum(embed) 用 footBarHTML。
- app.css 末尾：`.dtl-rt`。

## v0.96.0
- adult.js：刪掉 dailyView／footPanelHTML／footVideo；route 的 `#daily` 沒有 dailyRt 時 `location.replace('#all')`；footOf／footBarHTML 只剩 all／trips／例行 id；allView 末尾加 `#dmv`（搬進旅行包，排除例行）；兩個月曆圖例加 `.one`，「回本月」同一行。
- app.css 末尾：`.rtbar` 只能橫向（touch-action:pan-x）、`.callegend.c2.one`。

## v0.97.0
- routines.js：新增 `reorderRoutines(ids)`（照 ids 重排 fc-routines，沒列到的接後面）。
- adult.js 設定頁：區塊順序改為 tabsec → 例行地點 → skinsec → 吊飾網址 → 地圖 → 求助貼紙；例行列包在 `#rtdrag`，`.rt-hd` 把手 pointer 拖拉，放開後 `reorderRoutines`；已釘的列顯示 `.rt-pin`。
- app.css 末尾：`.rt-hd`、`.st-r.drag`、`.rt-pin`。

## v0.98.0
- adult.js：`tripsPinned()`／`tripsHidden()`（setting `tripsHide`）／`footItems()`（setting `footOrder`＝['trips', 例行id…] 的順序）；tabOK／tabLabel 支援 `'trips'`（href `#trips`）；route 的 drawTabs 在 `#trips` 且已釘時亮 `trips`；footBarHTML 照 footItems 排；設定頁清單 `#rtdrag` 含旅行列，拖拉後同時存 footOrder 與 reorderRoutines；新增 `tripsSheet()`；tabSec 候選加 `'trips'`。
- app.css 末尾：`.rt-pin.off`。

## v0.99.0
- adult.js：新增 `openShareList(photos, place, ts)`（openShareFor 改用它）、`shareTop(ms)`；rtAlbum 的 `#rtvid` 改成開發朋友圈；trips() 加 `#tnums`（drawCal 內算趟／張／站，dayPh 新增 `.p` 照片數）、`#tvid`、`#tpin`；`tabH()` 把底部分頁高度寫進 `--tabh`。
- share.js：草稿過期 2 小時（`m.saved`）；draftLoad 結尾 `dDirty = 有新加照片` ，單純恢復不更新時間。
- app.css 末尾：`#view .shr:not(.vmode) > .shr-ed{bottom:var(--tabh)}`。

## v0.100.0
- adult.js：trips() 右上角 `#tunpin`（tripsPinned 時才有），handler 拿掉 'trips' tab 並清 `tripsHide`。
- share.js drawWorks：`allBtn` 移到第一個 `.wk-mh`（月份標題列）；跨月時標題是 `data-wk="mpick"` 按鈕，`wkMp/wkMpY` 狀態畫 `.wk-mpv` 選年月面板；`mpy/mpm/mpx` 在 wkEl click handler 處理，`mpm` 跳到 `.wk-mh[data-mk]`。
- app.css 末尾：`.wk-mh`、`.wk-mopick`、`.wk-mpv/.wk-mpc/.wk-mpy/.wk-mpg`。

## v0.101.0
- gift.html：獨立頁，不載入 app 程式；參數 `u`（http/https 連結）、`m`（話，≤80）、`f`（署名，≤20）；副檔名判斷 img／vid／link；錯誤時顯示「打開禮物 ›」；內容都用 textContent。
- qr.js：qrcode-generator 2.0.4 的 ES module（MIT），share.js 的 `qrDraw` 動態載入。
- share.js：作品檢視 `.wk-gift` 按鈕 → `openGift(w)`（面板 `.gf-ov`，欄位 `#gfu/#gfm/#gff`，`mk()` 組網址、算長度提示、畫 QR；存 QR 走 shareFiles）。
- app.css 末尾：`.wk-gift`、`.gf-*`。

## v0.102.0
- adult.js：新增 `moreSheet(rows)`；rtAlbum 的 `#rtmore`、trips() 的 `#tmore` 取代原本的 `.rt-acts` 按鈕列、`#rtunpin`、`#tunpin`；旅行分享抽成 `tripShare`。
- app.css 末尾：`.topsearch.more`。

## v0.103.0
- adult.js：`moreSheet` 改成 `moreMenu(btn, rows)`（`.popmenu` 固定在按鈕下方右對齊，`.popmenu-bd` 透明遮罩，hashchange 關閉）；⋯ 改 SVG 三個圓點。
- app.css 末尾：`.row.between:has(> .topright){flex-wrap:nowrap}`、縮小 `.topright .hivebtn`、`.popmenu*`；移除 `.topsearch.more` 的 padding 補償。

## v0.103.1
- adult.js：rtAlbum 的 `#rtmore` 選單順序改為 記數據、做圖或短片、放到底部分頁。
- app.css 末尾：`#view .shr:not(.vmode) > .shr-ed{padding-bottom:0}`、`.ed-nav{padding-bottom:6px}`。

## v0.104.0
- share.js：作品集頂列加 `.wk-tr`（🎁 小禮物 `data-wk="gift"` ＋ 新作品），handler 在 'new' 之後；`openGift(null)` 不帶縮圖；作品檢視裡的 `.wk-gift` 按鈕拿掉。
- adult.js：allView dayCard 例行列 `.dtl-row.has-ic` ＋ `.dtl-ic`（rIcon），拿掉 `.dtl-rt` 標籤；rtAlbum 的 tlRow 每列也用例行圖案。
- app.css 末尾：`.dtl-row.has-ic::before{display:none}`、`.dtl-ic`、`.wk-tr`；`.wk-top` 右邊 50px 留白只留給彈窗（`.sheet-card .wk-top`）。

## v0.104.1
- adult.js rtAlbum.tlRow：拿掉 `.dc-top > .tl-dc-h`（名字 · N 次）。
- app.css 末尾：`.dtl-ic` line-height 0、`.dtl-ic .r-emo{top:-1.5px}`、背景 var(--card) 圓形遮住虛線。

## v0.105.0
- gift.js（新）：openGiftHub（入口＋做過的禮物，localStorage fc-gifts 只記 id/to/n/at）、openGiftWizard（三步精靈，照片縮到長邊 1280 q.72，超過約 3.4MB 降 1024 q.6，輸出 {v,id,to,from,end,music,at,photos:[{d,t}]}）、openGiftLink（舊的貼連結版）、qrDraw。
- gift.html：新增 ?g=編號（讀 gifts/編號.json）與 ?pv=1（蜂采預覽，postMessage 傳資料）；照片翻頁、音樂用 music.js 的 renderMusic 在手機合成（點開禮物盒時啟動）；舊的 ?u= 模式不變。
- share.js：移除 openGift/qrDraw，作品集 🎁 → openGiftHub。adult.js：旅行 ⋯ 與例行 ⋯ 選單加「做成小禮物」。app.css 末尾 .gh-* / .gw-*。

## v0.105.1
- adult.js：移除旅行／例行 ⋯ 選單的 openGiftHub 入口與 import。gift.html：pv 模式 ready 後自動點開禮物盒；startMusic 前設 navigator.audioSession.type='playback' 並播一段靜音 audio；wake() 在點翻頁或喇叭時 resume AudioContext。gift.js：預覽 iframe allow=autoplay、試聽同樣處理。

## v0.106.0
- gift.js：openGiftHub 置中卡片；openGiftLink 關閉後回 openGiftHub；openGiftWizard 四步（G.step 1–4，狀態 style/zoom/decor/decorAll/confetti/auto），底部分頁用 capture click 攔截（有做到一半先 confirmDlg），hashchange 關閉；影片 trimVideo/encodeClip（video→canvas.captureStream→MediaRecorder，長邊 640、900kbps、最長 10 秒、最多 2 段，小於 1.5MB 的 mp4/mov 直接放）；禮物檔 v:2，photos 項目有 v:1 表示影片（data:video/...）。
- gift.html：style（cream/polaroid/night，body class s-*）、zoom（.zm）、decor/decorAll（#fx 掉落）、confetti、auto（影片 ended 才翻）；拿掉蜜蜂與 audioSession／靜音 audio 處理，.mh 靜音提示。
- share.js：作品集上方列拿掉 data-wk="new" 按鈕，返回鍵文字（頁面模式「‹ 發朋友圈」、sheet「‹ 返回」）。app.css 末尾 v0.106.0 區塊。

## v0.107.0
- gift.js：ghGet/ghSet（localStorage fc-gh {t,repo,br}）、ghReq（fetch api.github.com，90 秒逾時）、ghUpload/ghDelete（Contents API，先 GET 取 sha）、ghCheck、openGhSetup（置中視窗）、openPv（整頁預覽 iframe ?pv=1）、saveRecord（禮物存進 works 資料庫：id 'gift-編號'、style 'gift'、files[0]=禮物檔 JSON、gift:{id,to,n,up,size}，所以會跟著備份）、drawGiftTab/openGiftDetail（作品集禮物分頁）、trimVideo 黃框（8 格縮圖列、pointer 拖移／調整長度）、makeOut（預覽與完成頁共用）、drawDone。
- 做禮物頁根元素 class 改 .gwz（舊的 .gw 是別的功能的 grid，撞名造成 margin 讓底部飄起來）；fit() 即時量 #tabs 高度設 bottom。
- works.js：workList 排除 style 'gift'，新增 giftList。share.js：作品集第三個分頁 data-wt="gift"（drawGiftTab），🎁 小禮物 → openGiftHub({onList})。adult.js：設定 → 進階加 #ghrow。

## v0.107.1
- app.css `.dlg` z-index 30→200（confirmDlg/inputDlg 在所有全頁/面板之上）
- gift.js: 測試失敗時再 fetch api.github.com/zen 分辨 netAll / netAuth

## v0.107.2
- gift.js: 授權碼 sanitize（ght 輸入與 ghReq header），ghReq net 錯誤帶 en 名稱

## v0.107.3
- gift.js ghReq: 網址 path 為空時不加結尾斜線（301 轉址 + 預檢 = TypeError）

## v0.107.4
- app.css 末尾：.shr-ed 與 .gsheet 全頁 sheet-card 取消 edUp 動畫

## v0.107.5
- gift.js drawGiftTab: 月/日時間軸 + .gt-r 橫條；record.gift 新增 end/c1，舊資料第一次讀檔補上
- works.js giftList 回傳 files；share.js 短片紀錄時間軸；app.css 末尾 .gt-r/.gt-m/.gt-e

## v0.107.6
- adult.js backupNudge: snackbar→視窗，門檻 30→7 天，snooze key fc-bk-snooze（3 天）

## v0.107.7
- share.js drawGo 按鈕字改名

## v0.107.8
- video.js: drawMap 改亮點＋虛線（tracePath/lit/pop/cur），opt.map / opt.end(card|line|none) / opt.endText；無地圖時 li=-1，postcard 用 B 版
- adult.js videoView: #vmap 開關、[data-en] 結尾、#ven 一句話；import video.js 加版本號
- config.js video.lineSec

## v0.107.9
- adult.js: dayCheckins/collectDay/dayView（route r==="day"）；openShareFor kind "d"；videoView 支援 id "day-<k>"；checkin 返回連結改回這一天；dayCard/entryHTML 連結改 #day/<k>
- app.css 末尾 .dv-*

## v0.107.10
- adult.js: dayView 每站前面 `.dv-dot`／`.dtl-ic`；videoView 版面改成 `.vf`（`.vtop`、`.vcard`、`.gs-more`），移除 `#vstyw`／地圖樣式，`#vest` 改 `#vsub`，`#vback` 在製作中顯示；gs 短片頁加灰色地圖列。
- app.css 末尾：`.dv-hd .dv-dot`、`.vf` 系列。

## v0.107.11
- adult.js videoView：`locN>=2` 才可勾地圖；video.js makeVideo／estimate 也要求至少 2 個定位點。

## v0.107.12
- adult.js: dayCard 改用 `.dc-phw/.dc-ph/.dc-tile[data-dkp]`＋`dayAll`；新增 `wireStrips(root)`（route 結尾呼叫）補 `.dc-left` +N。app.css 末尾 `.ft-day .dc-ph`。

## v0.107.13
- 新增 feat.js（功能開關、介紹小卡）：`featOn/setFeat/applyFeats/featCard/FEATS`；body class `no-trips／no-cap／no-help`（app.css 末尾）；設定頁最上面「功能」群組，孩子沿用 kidMode／kidGrow。safety.js 加 `blocked()`（求助關閉時定位鈕不作用，help-send 例外）。
- 規則：README／DEV-MAP 不寫孩子真名（用小童／大童）。

## v0.107.14
- app.css 末尾：`body.no-help .top .topgear{margin-left:auto}`（求助鈕藏起來時設定鈕靠右；注意 `.safety-btn + .topgear` 相鄰選擇器在 display:none 時仍成立，不能用）。

## v0.107.15
- app.css 末尾：`.top .topgear,.top .safety-btn` 共用同一組尺寸／邊框／陰影。

## v0.107.16
- adult.js：`placeOf/setPlace/isRtHidden/setRtHidden`（設定 fc-rtHide）；設定「我的例行」`.rt-row/.rt-seg`（app.css 末尾）；`tabSec` 候選只剩孩子、發朋友圈；足跡切換列 `item()` 略過 isRtHidden。tripsSheet 已無入口（可刪）。

## v0.107.17
- 我的例行每行順序：名字、三選一、⋮⋮（app.css 末尾 `.rt-row .rt-hd`）。

## v0.107.18
- adult.js settings()：區塊順序重排（功能→tabsec→我的例行→孩子→吊飾與貼紙→求助→地圖→資料與備份→skinsec→進階→關於）；`#kimp` 搬進孩子區；求助貼紙網址列併入吊飾與貼紙。

## v0.107.19
- ui.js：confirmDlg / inputDlg 點外面關閉（輸入有改動先確認）；app.css 末尾 .dlg/.dlg-card 動畫 dlgin/dlgbg。

## v0.107.20
- 新檔 textfit.js（balanced / wrapBalanced / fitLines）：postcard.js wrap、video.js 片頭與片尾、share.js capLines/capPlan/capDate 共用。
- share.js：各款卡片的文字改用 capLines；capDate 加 lim，窗框／雲朵兩行時加長卡片或縮短照片。
- adult.js、video.js 對 postcard.js 加 ?v=。

## v0.107.21
- share.js：#shrdoff 改成開關 #shrdon（在文字分頁最上面 .shr-date）；#shrmos 移到 .shr-labrow（照片效果同一行）。app.css 末尾 .shr-labrow / .shr-dsw。

## v0.107.22
- share.js：#shrdon 改成按鈕（.dseg-l）、#shrdl 變成 .shr-dseg 分段按鈕；app.css 末尾 .shr-dseg 系列。

## v0.107.23
- textfit.js：normText（連續點→…）、fitLines 改成行數優先、同行數內優先在逗號斷開。share.js：各款文字移除第二行縮進；#shrplh 字數提示（capSync 內更新）。postcard.js import textfit 版本號改 0.107.23。

## v0.107.24
- share.js：疊字共用 `frChars/frOn/frFontOf/frMask`；`addFrost(S,c)` 把霧面字疊到任何樣式第一張照片（`rendF` 包一層）；`shCut` 改為疊卡（字可無）；文字分頁 `#shrfr` 面板（`drawFrost`）；新狀態 `frOn frF frCol frA`（`cgs` 預設 .85，`cutc` 空字串＝不放字）
- app.css：`.shr-fr` 面板樣式

## v0.107.25
- share.js：`frOn` 預設關（舊作品疊卡自動 frOn=true）；`#shrfr` 移到文字分頁最後；`hitText` 加 34px 容錯；文字分頁且疊字開時 pointerdown 不拖照片、scroll 不進 mini

## v0.107.26
- share.js：`renderShape` 包 `shBase`，`S.deco`（CBG key／none）：造型以透明底畫一次 → 取外形遮罩 M → 底紋 multiply（疊卡不鋪）→ 還原 `S.shapes` 照片 → `cartoonBg().deco` 貼紙 contain 縮放並裁在 M 內；造型卡 UI「卡通裝飾」`data-op="deco:*"`；`deco` 進 workPut／restore／DKEYS／收藏快照。舊的 cartoon 樣式仍可顯示

## v0.107.27
- share.js：`shapeDeco(key,d,bw,bh,P,Mc)` 依照片區邊緣（`topY/botY`）放貼紙；`geoBack` 幾何底；照片還原用 `S.pclip`（shPhotos 記下的真正外形）∩ 每格；疊字 `softBlur`（逐半縮放）＋`frRound`（先糊再切邊磨圓）＋`frShape`；字體只剩 `frKey`＝bold/thin/ital（舊值當 bold）

## v0.107.28
- share.js：文字分頁 pane 2 重排；圖上字＝`#shrtx`（`S.txOn` 印在圖上、`S.txCp` 複製）；`#shrpl/#shrcapon` 移除；`S.legacy`（舊作品 `!w.u1`）沿用 `capIn/capOn` 直到使用者動文字框或勾選；workPut 加 `u1:1`；主題 `#shrkwrow` 由 `[data-kwt]` 切換；疊字面板緊湊版

## v0.107.29
- share.js：主題 `#shrkwm` 下拉（`[data-kwt]` 開關、`[data-kw]` 選、`[data-kwc]` 自己輸入走 `inputDlg`，點外面關）；`#shrkw/#shrkws/#shrkwrow` 移除；`.shr-two` 內含 `#shrpr/#shrnx`

## v0.107.30
- share.js：`drawHint` 提示句縮短（`#shrpvn` pre-line 兩行）、`setTab` 呼叫 `drawHint`；文字分頁移除第一條 `shr-hr`、文字框 rows=2；app.css 文字分頁間距收緊

## v0.107.31
- share.js: `S.frT`(all|first)、`frAll`、`addFrost(S,c,keep)`；九宮格 gridPreview/final render 疊字後再切；`fz()` 讓九宮格可拖/縮放字；面板 `#shrfrt`

## v0.107.32
- share.js: `S.sp`、`spOK/spOn/nTiles`；prepare 非九宮格分支把 c 切 3×3；paint 畫切線編號；go/作品集下載依 sp 反序；作品集大圖用 thumb

## v0.107.33
- app.css 末尾：`.tabs a.on>.ic/.tab-e` 浮起圓圈＋`tabpop` 動畫（reduced-motion 關閉）

## v0.107.34
- share.js: `S.sp` 改成 0/4/6/9（舊的 true＝9）；`spN/spDims`；樣式分頁最下面一排 `[data-sp]`

## v0.107.35
- app.css 末尾：`.tabs` 縮矮；編輯畫面開著時 `.tabs` z-index 70，`.shr-ed` bottom＝--tabh＋18px；#shrpvn margin 4px
- share.js drawHint：疊字提示改單行

## v0.108.0 成就
- achieve.js：achView（#ach／#ach/<id>）、cupSVG、editor（獎盃卡／照片卡、貼紙手勢）、detail、remindDlg、renderCard→saveImage、reminderCard（首頁 #achbox）、trophyDays（足跡月曆 .chtro）、initAch（入口按鈕放大動畫＋亮圈 .lit）
- store.js：fengcai-capsules v2 的 trophies；listTrophies/getTrophy/saveTrophy/deleteTrophy；備份 head.trophies（照片 _p）
- adult.js：route ach、足跡兩處 topright 放 trophyBtn、月曆 marks.tro
- app.css 末尾「成就」段

## v0.108.1
- achieve.js：achView 用 .tl-sec-h/.tl-rows/.tl-row/.tl-date；photoStage(t,url,sel,cap) 文字放框裡；renderCard 照片卡改拍立得版面（rr 圓角）
- app.css 末尾 v0.108.1 段

## v0.108.2
- achieve.js：`markSVG`／`drawCup` 畫獎盃中間的圖案或字（資料欄位 `icon`，可為圖案名或單一字；貼紙用 `m`）；`monthPicker` 沿用作品集的 `.wk-mpv` 樣式；`modal` 加 ✕ 並改用 click；`save()` 存檔前複製照片 Blob；`buildFile/shareFile` 存圖。

## v0.108.3
- achieve.js editor：結構 `.ae-top`（預覽＋按鈕）／`.ae-mid`（滑動）／`.ae-bot`（存好）；貼紙選取時 `stickerHTML` 帶 `[data-op=del|cp]`；`pinColor(t)` 時間軸顏色；舊獎盃卡（kind=cup）仍可看可編輯，不能新增。

## v0.108.4
- transition.js：`trPhase(種類,進度)` 回傳舊畫面 A／新畫面 B 的位置縮放透明度，`trWrap` 套用；video.js drawCard 與 growth.js 照片換照片使用；選擇存在設定 `videoTr`。

## v0.108.5
- transition.js：`trPicker(kind,seed)` 隨機挑轉場；`trPhase(kind,p,W,H,fo)` 的 fo 是放大要拉近的焦點；growth.js `focusPt`。adult.js growthSheet 主題句沿用 share.js 的 `.shr-tyrow/.shr-chip/.shr-kwm` 樣式。

## v0.108.6
- transition.js 只剩風格表 `TRANS/TRSEC/trKey/ez`；video.js 新版型 `push/sweep/still`（`layoutItems` 在 opt.tr 非 auto 時把自動版型換掉，自己指定的版型照舊），`drawItem` 的動作進度含淡入時間（il 可為負）；growth.js `motion()` 讓每張照片自己動。

## v0.108.7
- video.js／growth.js 錄影迴圈：`fn = floor(t*fps)`，每個整數格只畫一次、畫在 `fn/fps`；`imageSmoothingQuality='high'`；位元率 growth 9M／video 10M。

## v0.108.8
- growth.js：loadPrep 先縮圖（createImageBitmap，不支援就用 canvas）、okSrc 判斷可畫來源、停止錄影等待上限 5 秒；adult.js：growthSheet 製作後 finally 關閉 AudioContext

## v0.108.9
- growth.js／video.js：trk==='fade' 換照片時用 clip 的方塊（12 欄、亂數固定）；adult.js：片頭 #gi1 改 textarea（introEd），移除 #gi2／#gdt

## v0.108.10
- adult.js growthSheet 區塊順序：長度→音樂→風格→照片效果→地圖→更多設定（片頭／片尾 .gs-rowr／主題句／小夥伴）

## v0.108.11
- adult.js growthSheet：標題進 gs-top、移除 h2/gs-sub/.gs-add、.gs-chipf（手機相簿 input#gaddf）、.gs-hint、照片效果移到照片條下；growth.js：panZ/panTravel、slide 模式依掃過距離拉長 durs、進度回呼節流

## v0.108.12
- growth.js motion(..., gentle)：自動＝in/out 交替 5%、橫拍 fit-width＋blurBg（27×48 縮圖放大，WeakMap 快取）；pan 改為最多 700px；移除 panZ/panTravel/dims 拉長秒數

## v0.108.13
- growth.js 結尾釋放資源（tracks/cache bitmap/cv.width=0）、motion gentle 加 dir 飄移；adult.js ggo 沒錄到畫面自動重試一次、rvClose 釋放 video

## v0.108.14
- music.js：kick 0.7→0.2＋起音 30ms、shaker 大幅變小、bell 起音參數 at 預設 0.03；adult/gift/growth/video 的 import './music.js?v=' 帶版本

## v0.108.15
- growth.js：autoM（隨機且不連續相同）、pdir（滑動方向交替）、motion gentle 分 pan／其他；方塊淡入 blk 也用在自動的 still 照片

## v0.108.16
- growth.js：進度條移到畫面下方，與計數同一排

## v0.109.0
- growth.js：makeGrowthVideo 新增 opt.preview（opt.canvas 畫在畫面、不錄影、聲音接 ac.destination）、opt.arrange／onArrange（自動風格動作安排沿用）、onPlay、isCancelled；繪圖迴圈改為每次 rAF 都畫。
- adult.js：growthSheet 新增 #gprev 預覽與 .gs-vpo 預覽全螢幕層（gInfo、fxOf 快取、useArr）。

## v0.109.1
- growth.js：fitLines 改為「縮一點放一行→標點處平均兩行→避免孤字」；進度條 by 對齊 middle 基線。
- adult.js：growthSheet 更多設定順序（片頭→主題→片尾），移除 data-om=custom chip，#ggo 左／#gprev 右。

## v0.109.2
- growth.js：fitLines 改為包 textfit.js（fitLines／wrapBalanced）。
- adult.js：片尾加 #gpr／#gnx（句子歷史 gh／gp）；share.js 匯出 LINES。

## v0.110.0
- growth.js：commaTwo（逗號分兩行）、fitLines 回傳 left（B 對齊）、drawLs；片尾 info.outro 只有 def（例行統計）／custom／none，新增 info.outroDate；none 也會畫小夥伴。
- adult.js：growthSheet 更多設定＝句子風格＋片頭(#gi1,#gdi,#gpr1/#gnx1)＋片尾(#got,#gdo,#gpr2/#gnx2)＋#gstat；狀態 introTxt／outroT／introDate／outroDate／statsOn。

## v0.111.0
- growth.js：opt.ctl（paused／seek）＋opt.onTime；音樂 playFrom(off)；片頭片尾版面改成一組置中、tfont（info.fontKey：std／thin／kai）。
- adult.js：日期 pill（#gd1/#gd2、改日期面板 #gdp1/#gdp2、dFrom／dTo）、#gfont 字體、預覽進度拉桿（#vpr／#vppl）；dotRange 同年省略年份。

## v0.111.1
- adult.js：gtg（句子目標）改由 #gi1／#got 的 focus 決定，gtgHint 標示；類型 chip 點下去一律 gpick(gtg)。

## v0.111.2
- adult.js／app.css：.gs-rowt（標題＋chips 同一行）；#gfont 改 shr-chip；拿掉 #gtgh 提示字（目標格仍用框線標示）。

## v0.111.3
- adult.js：預覽 setPause()（SVG 圖示、點 .gs-vpw 切換、.gs-vpp 暫停符號）；gtg 預設 1。

## v0.111.4
- adult.js：日期 pill 只剩 #gd2（introDate 固定 false、outroDate 預設 true）；預覽按鈕字改「返回修改／確定製作」。

## v0.111.5
- adult.js：字體只剩 std（粗體）／thin（細體），舊設定 kai 視為 std；growth.js 的 kai 分支保留但不會被選到。

## v0.111.6
- adult.js growthSheet：修 const dlab 被行內註解吃掉（0.111.5 的錯）。教訓：行內加註解要放在句尾。

## v0.112.0
- pick.js：scan 新增 src 'ids'（指定打卡編號）；collectPick 多回傳 vids（打卡影片）、auds（錄音）。
- adult.js：rangeVideo 帶進影片（最多 2）、依打卡時間分組排序（x.o 是順序，byOrd 排序）、整理錄音給 growthSheet(extra.sounds)；全域 click 處理 [data-vg="trip:ID"] / [data-vg="day:日期"]；growthSheet 新增錄音列 #gsn、openSnd 面板、sndOpt()；openClip 改 3～8 秒；tLo()/tHi() 取範圍內最早／最晚時間。
- growth.js：opt.sounds 混音（sndPlan／sndFrom／sndStop），錄音期間音樂 duck；影片長度 1～8 秒。
- 舊的 #video/ 頁面程式還在（只是沒有按鈕連過去）。

## v0.112.1
- adult.js：HIVE_IC（三個蜂巢圖示）取代時光蜂巢的文字按鈕。app.css 最後面：.topright／.topgear／.safety-btn 圖示統一（無圓圈、42px）；標題 flex:1 加省略號，不再被圖示壓到。之後新增頁面右上角圖示，放進 .topright 就會自動一致。

## v0.113.0
- adult.js growthSheet：統計 `.gs-sum2` 改一行；移除頂部 `#gsgo2`；`#gfx/#glum` 移進 `.gs-more`；新增 `#gcpb`（給照片加一句話，資料存在照片物件 `x.cap`，傳進 makeGrowthVideo 的 photos[k].cap）。
- growth.js：`motion()` 自動風格遇到橫拍（寬高比 > 1.2）改走 pan；`dirOf` 非 pan 照片方向交替；每張 `cap` 在 draw() 底部畫一行字（tfont 700 76px、描邊、淡入淡出）。
- adult.js：旅行頁／打卡頁的做成短片回到 `#video/ID`（舊頁）；日常打卡頁 `data-vg="ck:ID"`；這一天 `addDayToTripDlg()`；錄音標籤用 `kidById(x.kidId)`。
- pick.js：「從記錄挑」下拉不再隱藏旅行。

## v0.114.0
- adult.js：`trip()` 內 `drawMv(day, info)` 移到日常（全部／單天）；`attachMap` 的 `onDay` 回呼；設定頁讀 localStorage `fc-perf` 顯示上次製作流暢度。
- video.js：`drawPlane`／`trailTo`／`landPlane`（小飛機，取代蜜蜂）；`makeVideo` 結尾寫入 `fc-perf`。
- growth.js：結尾寫入 `fc-perf`。

## v0.115.0
- video.js：`makeTripMap(data,opt)`（旅行地圖，整張地圖不動、小飛機沿路線飛）；`drawLanding`（片尾小飛機降落，從 makeVideo 裡抽出來給兩邊共用）。
- growth.js：`opt.travel = { map, labels, dayCards, postcard }`；`introBase`＋`mapS` 組成 `introS`（地圖接在片頭後面，不動照片時間軸）；`info.outro === 'postcard'` 畫結尾明信片。
- adult.js：`growthSheet` 的 `isTrip`／`tv`／`travelOpt`／`tInfo`；inPh 帶 `cid`。

## v0.115.1
- adult.js：旅行頁／旅行打卡頁「做成短片」改用 `data-vg="trip:ID"` 開 growthSheet；舊頁 `#video/ID` 留一個小連結對照。

## v0.115.2
- growth.js：`motion()` 的 pan 分支，有 focus 時 end＝停在焦點、start＝焦點另一側（距離 ≤ tr），沒 focus 維持原樣。

## v0.115.3
- adult.js：growthSheet 的 `#gcpb` 改「調整每張照片」列表（`data-gf` 點照片→`focusEditor`，沒有存在 store 的照片用 `__tmp` 暫存物件）；viewer 存焦點時 `__tmp` 不寫 store。
- app.css：`.gcth`／`.gcdot`，`.pv{z-index:250}` 讓設焦點畫面蓋過 `.dlg`。

## v0.115.4
- growth.js：`drawIcon` 遇到 ✈ 改畫 `drawPlane`；站名／一句話改用 `sprite()`（先畫成小圖快取）；`info.pair` 兩張上下拼：`a.pair`＋`b.skip`（b 長度 0，編號不變），`pairDraw`；轉場前一張遇到 skip 改用 `pk`；快取多留一張。
- adult.js：`#gpair` 開關、`pairOn`、inPh 帶 `thumb`（用縮圖判斷橫拍）。
- video.js：匯出 `drawPlane`。

## v0.115.5
- growth.js `loadImg`：`img.decode()` 失敗時改用 `createImageBitmap(blob)`；開頭預載四張加 `.catch` 跳過壞圖。

## v0.115.6
- adult.js：`canMove` 加入旅行，`mvTo` 旅行只允許同 cid（同一站）互換，否則 toast。
- growth.js：站名標籤改白字＋深色陰影；明信片縮放 `zs`（1→1.12），`drawLanding` t0=2.6，片尾 6.6 秒。

## v0.115.7
- growth.js：`ensure(k)` 含目前這一張；`notReady(t)` 為 'loading' 時 tick 凍結時鐘（tS 補償）、預覽停聲音，讀好後 `playFrom(t)` 接續。以前會 `lastImg` 頂替造成重複畫面。

## v0.115.8
- growth.js：`loadSafe(i)`（原圖 7 秒逾時→縮圖 4 秒→null）取代直接 loadPrep；`ensure` 只在 `cache[i]===undefined` 時載入（失敗 null 不再每格重試）；`stl` 等待時在畫面中央畫轉圈圈＋讀取中。

## v0.115.9
- pick.js collectPick 帶 `cap`；adult.js 一句話 oninput 防抖後 `store.updateMedia`（用 `x.rid||x.id`），焦點同樣改用 `x.rid||x.id`。
- video.js `drawLanding(..., box)`：有 box 時走 Catmull-Rom 穿過明信片外圍 6 點；growth.js 傳放大後的明信片框，t0=2.4 dur=2.6。

## v0.115.10
- growth.js：一句話改成 `capAt(txt,y0)`，拼圖時 a 的字畫在上半張底（hh-190）、b 的字畫在 H-360。
- video.js `drawLanding(...,box)`：路線改成 `NP` 正規化點（畫面比例）＋終點 (ex,ey)，Catmull-Rom 依弧長取點；growth.js 片尾 t0=2.2 dur=3.6。

## v0.115.11
- store.js `capGet/capSet`（localStorage fc-caps）；pick.js cap 優先讀 capGet 否則 m.cap；adult.js 一句話 oninput 直接 capSet，不再 updateMedia。
- video.js `drawLanding(...,box)`：路線改 6 段三次貝茲（`Q()` 把盒子座標轉畫面比例）＋弧長取點。

## v0.115.12
- localStorage `fc-smooth`='1' → growth.js `SM/SC`：畫布 720×1280、每次 draw 先 `setTransform(SC...)`、碼率 4Mbps；預設關。設定頁 `#smoothmode`。
