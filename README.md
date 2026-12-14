# Java 期中練習題庫

純靜態網站（HTML / CSS / JS），沒有後端，不需要建置。直接雙擊 `index.html` 就能開，也能原封不動放到 GitHub Pages、Cloudflare Pages 或 Vercel。

## 檔案

- `index.html`、`style.css`、`app.js`：網站本體
- `data/questions.js`：189 題的資料。要補解析、改分類都改這個檔

## 補解析、改分類

每題在 `data/questions.js` 裡是一行 JSON，重點欄位：

| 欄位 | 說明 |
|---|---|
| `topic` | 主題分類。要新增主題，同時改檔案開頭的 `TOPIC_ORDER` |
| `explanation` | 解析。已有 189 題的初稿，可以直接改寫。空行分段，用反引號包程式碼，例如 `` `i++` `` |
| `answer` | 正解選項的索引，從 0 開始（0 = A） |
| `expected` | 正解是「以上皆非」時，學生要輸入的正確輸出 |
| `hint` | 作答後在程式碼下方「終端機」顯示的內容（javac 訊息或執行輸出） |
| `check` | `javac` 表示答案是實際編譯執行驗證的；`已審` 表示人工計算且已審查；`人工` 表示人工計算、尚未審查（作答後會顯示警告） |
| `dupOf` | 與哪一題內容完全相同。首頁設定可以略過這些題目 |

答案由 Java 21 實際編譯執行得到。「有幾個無效敘述」這類無法直接執行的題目是人工計算，已審查（`已審`）。

## 部署到 GitHub Pages

1. 建一個 repo，把這個資料夾的內容放在根目錄並 push
2. Settings → Pages → Branch 選 `main`，資料夾選 `/ (root)`
3. 網址會是 `https://<帳號>.github.io/<repo>/`

## 作答紀錄

網站會請瀏覽器把資料標為持久儲存，並在超過 7 天沒匯出時於首頁提醒（`app.js` 開頭的 `BACKUP_DAYS`）。

存在每個人自己的瀏覽器（localStorage）。首頁的「匯出紀錄／匯入紀錄」可以備份或換裝置。答錯的題目進錯題本，連續答對 2 次後移出（`app.js` 開頭的 `CLEAR_STREAK`）。
