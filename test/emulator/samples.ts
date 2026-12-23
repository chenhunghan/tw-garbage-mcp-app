/**
 * Made-up stops in the shapes of the real files (December 2026). The roads,
 * numbers and plates are invented, the districts are real, and each city has
 * the oddities that its real file has.
 */
const json = (rows: object[]): string => `[\n${rows.map((r) => JSON.stringify(r)).join(",\n")}\n]\n`;

const taipei = (id: number, district: string, village: string, place: string, route: string, car: string, from: string, to: string, lng: string, lat: string) => ({ _id: id, 行政區: district, 里別: village, 分隊: "範例分隊", 地點: `臺北市${district}${place}`, 路線: route, 車次: car, 抵達時間: from, 離開時間: to, 經度: lng, 緯度: lat });
const TAIPEI = [
  taipei(1, "士林區", "範例里", "範例北路1段8號前", "範例-2", "第1車", "1630", "1640", "121.5250", "25.0950"),
  taipei(2, "士林區", "範例里", "範例北路1段40號", "範例-2", "第1車", "1645", "1650", "121.5252", "25.0962"),
  // After midnight the hours go on
  taipei(3, "士林區", "範例里", "樣品路113號前", "範例-2", "第3車", "2350", "2410", "121.5240", "25.0880"),
  taipei(4, "士林區", "樣品里", "樣品路16號對面", "範例-2", "第3車", "2411", "2413", "121.5245", "25.0870"),
  // Two days of its own, in the name only
  taipei(5, "文山區", "山坡里", "山坡路61巷30號(週一、週五收運)", "山坡-1", "第1車", "1456", "1457", "121.5760", "24.9870"),
  // The real file has one position that can't be read
  taipei(6, "南港區", "範例里", "壞掉路3段2巷", "壞掉-2", "第2車", "1951", "2000", "121.6160628", " 25.036617734018307,"),
  taipei(7, "中山區", "範例里", "範例北路2段15號", "範例-3", "第1車", "1720", "1725", "121.5227", "25.0540"),
];

const newTaipei = (district: string, line: string, name: string, rank: number, place: string, time: string, garbage: string, recycling: string, food: string, lng: string, lat: string) => ({ city: district, lineid: line, linename: name, rank: String(rank), name: place, village: "樣本里", longitude: lng, latitude: lat, time, garbageDays: garbage, recyclingDays: recycling, foodscrapsDays: food });
const NEW_TAIPEI = [
  newTaipei("板橋區", "220901", "甲路線下午", 1, "範例路一段188巷口", "13:47", "12456", "14", "12456", "121.4660", "25.0200"),
  newTaipei("板橋區", "220901", "甲路線下午", 2, "範例路一段188巷11弄62號", "13:50", "12456", "14", "12456", "121.4670", "25.0205"),
  newTaipei("板橋區", "220902", "甲路線晚上", 1, "範例路一段100號", "18:40", "12456", "12456", "12456", "121.4640", "25.0190"),
  newTaipei("板橋區", "220902", "甲路線晚上", 2, "範例路一段188巷口", "18:47", "12456", "12456", "12456", "121.4660", "25.0200"),
  newTaipei("板橋區", "220902", "甲路線晚上", 3, "範例路一段188巷11弄62號", "18:50", "12456", "12456", "12456", "121.4670", "25.0205"),
  // The same name in another district is another route
  newTaipei("新莊區", "242901", "甲路線晚上", 1, "樣品街5號", "19:00", "1245", "15", "1245", "121.4500", "25.0350"),
  newTaipei("坪林區", "232901", "乙路線", 1, "樣品街7號", "09:00", "", "", "", "121.7100", "24.9370"),
];

const taichung = (place: string, route: string, from: string, to: string, days: object, lng = "120.6763", lat = "24.1450") => ({ area: "中區", village: "範例里", route, location: place, arrivalTime: from, departureTime: to, longitude: lng, latitude: lat, ...days });
const TAICHUNG = [
  // One plate goes out several times a day
  taichung("範例路一段143號", "900-XX", "0700", "0700", { recyclingDays: "3" }),
  taichung("範例路一段143號", "900-XX", "1525", "1525", { garbageDays: "12456", recyclingDays: "146" }),
  taichung("範例路一段81號", "900-XX", "1535", "1535", { garbageDays: "12456", recyclingDays: "146" }, "120.6770", "24.1455"),
  taichung("樣品路二段9號", "900-XX", "1905", "1910", { garbageDays: "12456" }, "120.6800", "24.1400"),
];

const KAOHSIUNG = [
  { area: "三民區", village: "範例里", route: "XXX-3322", location: "範例三路23號", type: "定點", arrivalTime: "1902", departureTime: "1904", longitude: "120.300000", latitude: "22.640000", collectionType: "garbage" },
  { area: "三民區", village: "範例里", route: "XXX-3322", location: "範例三路131號", type: "定點", arrivalTime: "1849", departureTime: "1852", longitude: "120.303000", latitude: "22.640500", collectionType: "garbage" },
  { area: "鳳山區", village: "樣品里", route: "XXX-7653", location: "樣品東街48號", type: "定點", arrivalTime: "1930", departureTime: "1931", longitude: "120.360000", latitude: "22.620000", collectionType: "garbage" },
];

const ministry = (district: string, route: string, seq: number, place: string, from: string, garbage: string, recycling: string) => ({ district, routeSeq: `N${route.length}`, route: `${district} ${route}`, seq, location: place, arrivalTime: from, departureTime: "0000", longitude: "120.3200", latitude: "23.8600", garbageDays: garbage, ...(recycling && { recyclingDays: recycling }), foodscrapsDays: garbage });
const CHANGHUA = [
  // Early in the morning is right for this one
  ministry("大城鄉", "範例線", 1, "範例村-樣品路", "0400", "14", ""),
  ministry("大城鄉", "範例線", 2, "範例村-中間路", "0420", "14", ""),
  ministry("大城鄉", "範例線", 3, "彰化縣大城鄉範例路1號", "0530", "14", ""),
  ministry("彰化市", "樣品線", 1, "樣品路三段897號(週二四六清運)", "1800", "12456", "25"),
];
const CHIAYI_CITY = [ministry("嘉義市", "定點", 1, "範例街口", "2230", "12456", "25"), ministry("嘉義市", "定點", 2, "中央路309號", "0320", "12456", "25")];

const yilan = (seq: number, place: string, from: string) => ({ district: "三星鄉", route: "三星鄉 範例區(周四)", seq, location: place, arrivalTime: from, departureTime: "1605", longitude: "121.6683", latitude: "24.6676", car: "XXX-0187", garbageDays: "4", recyclingDays: "4" });
const YILAN = [yilan(1, "範例五路口", "1600"), yilan(2, "範例五路265巷143號", "0000"), yilan(3, "範例五路300號", "1615")];

const keelung = (district: string, seq: number, place: string, from: string, to: string) => ({ district, routeId: "65fab", route: "1-1範例路口", stopId: `65f${seq}`, seq, location: place, arrivalTime: from, departureTime: to, longitude: "121.7400", latitude: "25.1300", garbageDays: "12456", recyclingDays: "25", foodscrapsDays: "12456" });
const KEELUNG = [keelung("中山區", 1, "範例路1號", "1735", "1736"), keelung("中山區", 2, "範例路9號", "1737", "1739")];

const site = (kind: "station" | "foodscraps", district: string, name: string, address: string, more: object, lng: number, lat: number) => ({ kind, 行政區: district, 分隊: name, 地址: address, ...more, 經度: lng, 緯度: lat });
const DROPOFF = [
  site("station", "士林區", "範例", "臺北市士林區範例北路1段211之3號", { 電話: "(02)00000001", 備註: "周三、周日開放時間為06：00~16：00，其餘開放時間為06：00~22：00" }, 121.526, 25.097),
  site("station", "士林區", "樣品", "臺北市士林區樣品路臨692號對面", { 電話: "(02)00000002", 備註: "開放時間08：00~08：30(每周三、日、颱風天、停班日暫停開放)，僅收受一般垃圾(不含廚餘)" }, 121.51, 25.08),
  site("station", "中山區", "看板", "臺北市中山區看板路1號", { 電話: "(02)00000003", 備註: "請洽現場人員" }, 121.523, 25.055),
  site("foodscraps", "中山區", "廚餘", "臺北市中山區看板路9號", { 時間: "18：00~20：00", 備註: "公園前" }, 121.524, 25.056),
];
const BINS = [
  { 行政區: "士林區", 地址: "範例北路1段180號對面", 經度: 121.5251, 緯度: 25.0951, 備註: "嚴禁投入家用垃圾，違者重罰新臺幣6000元", 設置單位: "環境保護局", kind: "street" },
  { 行政區: "士林區", 地址: "範例捷運站", 經度: 121.5262, 緯度: 25.093, 備註: "7處", 設置單位: "捷運公司", kind: "venue" },
];

/** What the host publishes, by name */
export const FILES: Record<string, string> = {
  "trash-collection-points": JSON.stringify({ result: { count: TAIPEI.length, limit: 5000, offset: 0, sort: "", results: TAIPEI } }),
  "new-taipei-trash-collection-points": json(NEW_TAIPEI),
  "taichung-trash-collection-points": json(TAICHUNG),
  "kaohsiung-trash-collection-points": json(KAOHSIUNG),
  "changhua-trash-collection-points": json(CHANGHUA),
  "chiayi-city-trash-collection-points": json(CHIAYI_CITY),
  "yilan-trash-collection-points": json(YILAN),
  "keelung-trash-collection-points": json(KEELUNG),
  "taipei-dropoff": json(DROPOFF),
  "taipei-street-bins": json(BINS),
};
/** When each was changed and last compared, as the host's own list says */
export const DATES: Record<string, { updatedAt: string; checkedAt: string; records: number }> = Object.fromEntries(
  ["taipei", "new-taipei", "taichung", "kaohsiung", "changhua", "chiayi-city", "yilan", "keelung", "taipei-dropoff", "taipei-bins"].map((name) => [name, { updatedAt: "2026-12-14T02:09:14.199Z", checkedAt: "2026-12-21T02:09:14.199Z", records: 7 }]),
);

const pad = (n: number): string => String(n).padStart(2, "0");
/** One row of each city's feed, reported at a moment */
export function truckIn(city: "new-taipei" | "taichung", { at, line = "220902", car = "XXX-0001", lat, lng, near = "新北市板橋區範例路一段100號" }: { at: number; line?: string; car?: string; lat: number; lng: number; near?: string }) {
  const t = new Date(at + 8 * 3_600_000);
  const [y, mo, d, h, mi, s] = [t.getUTCFullYear(), pad(t.getUTCMonth() + 1), pad(t.getUTCDate()), pad(t.getUTCHours()), pad(t.getUTCMinutes()), pad(t.getUTCSeconds())];
  return city === "new-taipei" ? { lineid: line, car, time: `${y}/${mo}/${d} ${h}:${mi}:${s}`, location: near, longitude: String(lng), latitude: String(lat), cityid: "6500100", cityname: "板橋區" } : { lineid: line, car, time: `${y}${mo}${d}T${h}${mi}${s}`, location: near, X: String(lng), Y: String(lat), SpeedValue: "0", OverSpeed: "" };
}
