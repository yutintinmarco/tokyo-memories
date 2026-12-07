# 東京秋日漫遊 V11

孝感動天東京團的家庭旅行紀念網站。網站使用 HTML、CSS 和 JavaScript，瀏覽和維護相簿毋須安裝網站套件或設定資料庫。

## 本機瀏覽

在專案資料夾執行以下指令（每次重建請先移除舊的 _site 輸出資料夾，或指定新的輸出資料夾），再開啟 http://127.0.0.1:8000/。

```sh
node scripts/prepare-pages.mjs _site
python3 -m http.server 8000 --bind 127.0.0.1 --directory _site
```

單檔 HTML 預覽已內嵌素材，可以獨立開啟。原始網站經 HTTP 讀取相片清單。

## 首次發佈到 GitHub Pages

1. 先決定家人相片可以公開到甚麼程度。一般 GitHub Pages 網站可供公眾瀏覽，即使儲存庫是私人的。保留的 `noindex` 向搜尋器要求不要建立索引，沒有登入或存取限制。公開儲存庫亦會公開媒體檔案及提交紀錄，包括曾上載但未放入相簿的相片。如相片只限家人，應先安排有存取控制的主機。
2. 獲批准後，把 ZIP 內的檔案放到指定 GitHub 儲存庫的 `main` 分支根目錄。保留隱藏的 `.github` 資料夾和 `.pages.yml`。在 **Settings → Pages → Source** 選 **GitHub Actions**。
3. 確認可以發佈後，到 **Settings → Secrets and variables → Actions → Variables** 新增儲存庫變數 `TOKYO_PAGES_ENABLED`，值為 `true`。這是普通設定值，毋須提供 access token。
4. 到 **Actions → Publish Tokyo Memories → Run workflow**，選 `main` 後執行一次。成功後按 **Settings → Pages → Visit site** 確認網站及 WhatsApp 分享。之後在 Pages CMS 儲存至 `main`，可自動觸發更新。
5. 通常毋須手動設定連結。部署以設定的 Pages 網址填寫分享資料，包括儲存庫子目錄。要自訂時，在 `dist/index.html` 將 `og:url` 及 `og:image` 設為正式 HTTPS 網址。其他靜態主機可執行 `node scripts/prepare-pages.mjs _site`，將 `_site/` 作為網站目錄，並在發佈前設定上述兩個分享網址。

部署會檢查相片、日期及地點。漏了相片檔案會停止更新，現有網站繼續使用上一次成功的版本。修正後儲存即可重新觸發。部署檔只包括網站有用到的媒體，即使尚未選入相簿的上載已存在於儲存庫。

[GitHub Pages 設定及可見性](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 連接 Pages CMS

1. 獲批准後，用 GitHub 登入 [Pages CMS](https://app.pagescms.org/)。安裝 GitHub App 時只選這個儲存庫。
2. 在 Pages CMS 選該儲存庫及 `main` 分支。從側欄開啟「旅行相片庫」或「旅行相片管理」。
3. 首次可用一張已同意分享的相測試。儲存後，在 GitHub **Actions** 查看自動部署結果，再核對網站的相簿及日記。

[Pages CMS 快速開始](https://pagescms.org/docs/quick-start/)

## 日常管理相片

| 需要做嘅事 | 做法 |
| --- | --- |
| 一次上載多張 | 在「旅行相片庫」切換格狀檢視，按 **Upload** 選取多張相。然後到「旅行相片管理」逐張新增相片記錄，從相片庫選取已上載的檔案。列表顯示縮圖欄，可按日期、景點或排序欄排序，亦可搜尋相片說明。 |
| 填資料 | 填相片說明及旅程日期。到訪地點可留空。同一日可有多張。 |
| 加到旅行日記 | 選同一日的地點，開啟「顯示於旅行日記」。每站最多顯示三張代表相片。 |
| 揀主相 | 對家庭合照開啟「設為該景點主相」。設定咗多張時，清單中第一張優先。沒有設定時，首張代表相片會成為主相。 |
| 改次序 | 打開相片記錄修改「排序」數字，然後按 **Save**。初始每張相隔 10，可插入中間數值；同數字以檔名排序。 |
| 換相 | 在原有項目選取另一張相，便可沿用日期、地點、次序及說明。先確定原檔沒有其他用途，再決定是否從媒體庫移除。 |
| 移除相片 | 先在「旅行相片管理」移除項目及儲存，日記會同步。若也要移除媒體檔，待更新成功後再刪。皇居七人合照的檔案同時用於首頁，請保留該檔案。 |

手機或 iPad 可在瀏覽器開啟管理介面。相片宜用 WebP 或 JPEG，長邊約 1600 至 2000 像素，保留原比例。公開前可在匯出時移除 GPS 等相片中繼資料。已有的裁切及焦點設定會繼續套用到相簿預覽。

[Pages CMS 媒體管理](https://pagescms.org/docs/guides/media/)

## 原始檔案

Pages CMS 相片記錄的唯一來源是 `dist/photo-records/*.json`；部署時按排序生成公開的 `photos.json`。舊的自製 Photo Manager 已停用，以免修改已不再使用的舊資料來源。行程和明信片原始資料在 `dist/album.js`。日常管理相片毋須執行腳本。畫圖用的原始日本國土地理院底圖與改繪後的 WebP 一併保留在 ZIP；原始底圖不會進入 GitHub Pages 發佈檔。地圖保留原裁切投影比例及北向，景點標記為約略位置，成田機場另圖比例不同。
