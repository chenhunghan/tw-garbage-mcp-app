# The data

Nothing here is copied into this repository: each server fetches what it needs.

## Where it comes from

The cities, counties and the environment ministry (環境部) publish the stops. [taiwan-garbage-truck-map](https://github.com/Yukaii/taiwan-garbage-truck-map) collects them once a week, puts them into one file for each city, looks up positions where the city gives none, and publishes the files at `garbage.yukai.dev` for its own map. This program reads those files. The live positions come straight from the two cities.

| What | Published by | Dataset |
| --- | --- | --- |
| 臺北市: stops | 臺北市政府環境保護局 | [data.taipei](https://data.taipei/), a6e90031-7ec4-4089-afb5-361a4efe7202 |
| 臺北市: drop-off sites | 臺北市政府環境保護局 | [臺北市垃圾資源回收、廚餘回收限時收受點](https://data.gov.tw/dataset/132357), [臺北市週三、週日廚餘專用限時收受點](https://data.gov.tw/dataset/137767) |
| 臺北市: street bins | 臺北市政府環境保護局 | [臺北市行人專用清潔箱](https://data.gov.tw/dataset/121355) |
| 新北市: stops | 新北市政府環境保護局 | [新北市垃圾車路線](https://data.gov.tw/dataset/125664) |
| 新北市: live | 新北市政府環境保護局 | [新北市垃圾清運車輛所在位置](https://data.gov.tw/dataset/122972) |
| 臺中市: stops | 臺中市政府環境保護局 | [臺中市定時定點垃圾收運地點](https://data.gov.tw/dataset/84004) |
| 臺中市: live | 臺中市政府環境保護局 | [臺中市垃圾清運及資源回收車動態資訊](https://data.gov.tw/dataset/83558) |
| 高雄市 | 高雄市政府環境保護局 | [高雄市垃圾車到點時間預估](https://data.gov.tw/dataset/117726) |
| 臺南市 | 臺南市政府環境保護局 | [臺南市垃圾清運點資料](https://data.tainan.gov.tw/DataSet/Detail/57aaa860-bb03-43c2-a797-73971d6cc73d) |
| 宜蘭縣 | 宜蘭縣政府環境保護局 | [「宜蘭垃圾車APP」各鄉鎮市清運點資料](https://data.gov.tw/dataset/128901) |
| 基隆市 | 基隆市環境保護局 | [its own search page](https://green-cycle.klcg.gov.tw/) |
| 桃園市 | 桃園市政府環境管理處 | [its own search page](https://route.tyoem.gov.tw/) |
| 新竹市 | 新竹市環境保護局 | [its own search page](https://7966.hccg.gov.tw/) |
| 新竹縣, 苗栗縣, 彰化縣, 南投縣, 雲林縣, 嘉義市, 嘉義縣, 屏東縣, 花蓮縣, 臺東縣, 澎湖縣, 金門縣, 連江縣 | 環境部 | [全國垃圾車清運路線查詢網](https://hwms.moenv.gov.tw/dispPageBox/route/routeCP.aspx?ddsPageID=ROUTE) |

The datasets are under [政府資料開放授權條款－第1版](https://data.gov.tw/license), the government's open data licence, version 1 (read in December 2026). It allows any use, also changed, when the publisher is named. It doesn't mean that a publisher approves of this program or answers for it. Three cities' search pages and the ministry's site aren't datasets on data.gov.tw: that they may be used in the same way is what taiwan-garbage-truck-map says, not something found on their pages.

## What it can't tell

Every answer says what matters for its city.

- **The times are the plan.** Nobody publishes changes for holidays, typhoons or roadworks in it.
- **臺北市 and 高雄市 have no weekdays.** The program uses the rule for the whole city: no collection on Wednesday and Sunday. taiwan-garbage-truck-map took Taipei's from the environment bureau's page, and the city's separate list of places for food scraps on just those two days fits it. For Kaohsiung only other people's pages were found.
- **Some names say days of their own,** such as 「(週一、週五收運)」: 37 stops in Taipei, 17 in New Taipei, 11 in Tainan. When they don't match the days in the data, the answer says to go by the name, and gives no next date.
- **高雄市:** the file has one entry for a place, so other rounds may be missing. Nothing about recycling or food scraps.
- **臺中市:** only a place's first time each day for garbage and the first for recycling.
- **Food scraps** in 桃園市, 基隆市 and 新竹市 are taken to be on the garbage days. The cities don't say.
- **Positions** in 臺中市, 高雄市 and the ministry's counties were looked up from the address. The ministry's stops that weren't found are missing.
- **When the truck leaves** is given by the city only for some. The files have made-up times for others ("5 minutes later"), so those are left out.
- **Two routes with one name in one city** are mixed up in `garbage_route`, unless the district is said. In 臺北市 also then, because its data doesn't number the stops of a route. The answer names both districts.
- **Places without any stop:** 龍崎區; 口湖鄉, 東勢鄉; 五峰鄉; 泰安鄉, 獅潭鄉, 西湖鄉, 頭屋鄉; 南投縣信義鄉; 布袋鎮; 來義鄉, 恆春鎮, 春日鄉, 泰武鄉, 獅子鄉, 萬丹鄉, 萬巒鄉; 卑南鄉, 延平鄉, 長濱鄉; 七美鄉, 白沙鄉; 烏坵鄉.

## After midnight

Taipei writes 24:10 for ten past midnight. The day is then the one before: a truck of Monday comes on Tuesday at 00:10, and the answer says so.

A few times are in the small hours without that. Where the stops before and after are hours away, the time is a gap or a slip (4 stops in December 2026: 04:59, 01:01 and twice 00:00), and the answer calls it that. Two others, 01:00 in 臺東市 and 03:20 in 嘉義市, look real, but the data doesn't say which night is meant, so no date is worked out. Trucks at 04:00 to 05:00 in 大城鄉 and 佳冬鄉 fit their routes.

## The live positions

- **新北市** answered from abroad in 2 seconds. In the small hours it had one truck, whose report was 5 hours old. The city says that only trucks at work are in it, and that it's renewed every 2 minutes.
- **臺中市** didn't answer from Europe within 3 minutes (December 2026). On Cloudflare the requests are meant to leave from Taiwan (`placement` in `wrangler.jsonc`). Whether it answers those isn't known. The shape of its answer is known only from taiwan-garbage-truck-map.
- A position older than 10 minutes isn't shown as live.
- 高雄市 has a feed too, which taiwan-garbage-truck-map says answers only inside Taiwan. This program doesn't use it.

The numbers here were counted in the files of 21 December 2026: 127,649 stops in 22 cities and counties.
