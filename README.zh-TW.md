# tw-garbage-mcp-app：用 AI 助理查垃圾車

[English](README.md)

問 Claude、ChatGPT、Muse 或其他 AI 助理，垃圾車什麼時候、在哪裡停。全臺灣都能查。這是一個免費、由你自己執行的 MCP 伺服器。例如：

- 今晚垃圾車幾點到新北市板橋區文化路一段188巷附近？
- 明天附近哪裡可以丟資源回收？
- 我錯過了，同一台車接下來停哪裡？
- 垃圾車現在到哪了？（新北市、臺中市）
- 大安區哪個限時收受點現在有開？（臺北市）

> **非官方。** 沒有任何縣市政府製作、檢查或認可它。

> **時間是預定的時間。** 垃圾車可能早到或晚到，遇到假日和颱風會有變動。變動由各縣市公告，這個程式不會知道。

能涵蓋全部 22 個縣市，要感謝 Yukai Huang 和貢獻者們的 [taiwan-garbage-truck-map](https://github.com/Yukaii/taiwan-garbage-truck-map)。他們每週收集、整理並公開各縣市的開放資料，這裡的搜尋方式也改寫自他們的程式。想看地圖，或不想安裝任何東西，請直接用他們的 [garbage.yukai.dev](https://garbage.yukai.dev) 和 [MCP 伺服器](https://mcp.garbage.yukai.dev)，非常好用。這個專案沒有地圖，是給想自己執行一份的人：你查的地點只留在你自己的伺服器。

## 可以做什麼

| 你想知道 | 它會用 |
|---|---|
| 某個地址、路、里或座標附近，垃圾車什麼時候來 | `garbage_when` |
| 一條路線依序停哪些地方 | `garbage_route` |
| 垃圾車現在在哪裡（新北市、臺中市） | `garbage_trucks_now` |
| 臺北市的限時收受點有沒有開，以及路邊的行人專用清潔箱 | `garbage_dropoff_taipei` |

回答像這樣：

> "文化路1段188巷11弄62號", 新北市 "板橋區 百壽里"
> - 13:47, route "220052 C17路線 下午": garbage, recycling and food scraps Mon Tue Thu Fri Sat. Next: today 13:47.
> - 18:47, route "220103 C17路線晚上": garbage, recycling and food scraps Mon Tue Thu Fri Sat. Next: today 18:47.

給助理的文字是英文，助理會用你的語言回答。門牌不必剛好是清運點，它會找同一條路上最近的。資料沒寫的，它會直說，不會自己編時間。

## 資料的限制

- **即時位置**只有新北市和臺中市有。2026 年 12 月從國外測試時，臺中市的服務沒有回應。在 Cloudflare 上，你的伺服器會要求 Cloudflare 從臺灣送出查詢，但臺中市的服務會不會回應，還沒有實際確認過。查不到時它會說明，並改給預定時間。
- **臺北市和高雄市的資料沒有星期**，這裡用全市的規則：星期三和星期日不收。
- **高雄市**每個地點只有一個時間，也沒有資源回收的資料。
- **少數鄉鎮沒有資料**，例如恆春鎮。

全部的資料來源和限制：[docs/data.md](docs/data.md)（英文）。

## 兩種執行方式

功能相同，都免費。

| | [在 Cloudflare](#在-cloudflare) | [在自己的電腦](#在自己的電腦) |
| --- | --- | --- |
| 適用 | 任何助理，手機和網頁也可以 | 那台電腦上的助理 |
| 何時能用 | 隨時 | 電腦開著的時候 |
| 需要 | Cloudflare 和 GitHub 帳號 | [Node.js](https://nodejs.org) 22.19 或更新版本 |

## 在 Cloudflare

你需要免費的 [Cloudflare](https://dash.cloudflare.com/sign-up) 帳號和免費的 [GitHub](https://github.com/signup) 帳號。Cloudflare 會在 GitHub 放一份你自己的程式副本，並用它執行你的伺服器。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/chenhunghan/tw-garbage-mcp-app)

1. 按 **Deploy to Cloudflare** 並登入，需要時連接 GitHub。勾選 **Create private Git repository**。
2. 填入 **OWNER_PIN**：自己選一組只有你知道的新 PIN 碼，至少 6 個字元。其他都不用改，按 **Deploy**。
3. 打開你的伺服器網址 `https://tw-garbage-mcp-app.<你的名稱>.workers.dev`，頁面會教你怎麼加到助理。
4. 在同一個頁面打開 **設定**，再到 **更新**，照步驟做。

不要在聊天裡輸入 PIN 碼。你的伺服器只會在自己的頁面上問。

**更新：** 開啟後，你的副本每天檢查一次新版本並自動安裝，PIN 碼和已連接的助理都不變。能控制這個專案的人因此能改變你的伺服器，信任才開啟。

**移除：** 在 Cloudflare 刪除 Worker，再刪除 GitHub 上的副本。

## 在自己的電腦

給在那台電腦上執行的助理，例如 Claude Code 和 Claude Desktop。需要 [Git](https://git-scm.com) 和 Node.js：

```sh
git clone https://github.com/chenhunghan/tw-garbage-mcp-app.git
cd tw-garbage-mcp-app
npm ci && npm run build:local
```

Claude Code 請在同一個資料夾執行：

```sh
claude mcp add --scope user garbage -- node "$PWD/dist/index.js"
```

其他助理請新增本機（stdio）MCP 伺服器，指令是 `node`，參數是 `dist/index.js` 的完整路徑。

更新時執行 `git pull && npm ci && npm run build:local`，再重新啟動助理。要刪除時先執行 `node dist/index.js reset`，再刪除資料夾。

## 誰會知道什麼

- **你查的地點只留在你的伺服器，** 不會寫下來，也沒有記錄檔。
- **你的伺服器不會自己去查，** 只有助理使用它時才會，包括你請助理設定的提醒。
- **`garbage.yukai.dev` 只會知道是哪個縣市，** 因為你的伺服器會下載整個縣市的檔案，每天最多確認一次有沒有新版。
- **新北市和臺中市只會知道有人要看垃圾車的位置，** 而且一次要全部的車。
- **助理背後的公司看得到你問的問題和答案。**

細節：[SECURITY.md](SECURITY.md)（英文）。

## 授權

[MIT](LICENSE)。改寫自 taiwan-garbage-truck-map 的部分，授權聲明在 [THIRD_PARTY.md](THIRD_PARTY.md)。資料屬於各縣市政府和環境部，依[政府資料開放授權條款－第1版](https://data.gov.tw/license)使用，[來源在這裡](docs/data.md#where-it-comes-from)。
