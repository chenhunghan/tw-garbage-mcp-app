/**
 * The 22 cities and counties of Taiwan: their names and districts, the file that
 * each one's stops come from, and what that file can't tell. The lists of
 * districts are adapted from taiwan-garbage-truck-map (see THIRD_PARTY.md).
 */
import type { Shape } from "./stops/read.ts";

export const CITY_IDS = [
  "taipei", "new-taipei", "keelung", "taoyuan", "hsinchu", "hsinchu-county", "miaoli", "taichung", "changhua", "nantou", "yunlin",
  "chiayi-city", "chiayi-county", "tainan", "kaohsiung", "pingtung", "yilan", "hualien", "taitung", "penghu", "kinmen", "lienchiang",
] as const;
export type CityId = (typeof CITY_IDS)[number];

export interface City {
  /** With 台, as the search writes it */
  name: string;
  /** The file at the host, without ".json" */
  file: string;
  shape: Shape;
  districts: string[];
  /** South, north, west, east of its stops, so that a position finds its city */
  extent: [number, number, number, number];
  /** What a person should know about this city's data, told with every answer */
  notes: string[];
}

const NO_WEEKDAYS = (name: string) => `${name}'s data has no weekdays. The days here are the citywide rule: no collection on Wednesday and Sunday.`;
const ROUGH = "Positions were looked up from the addresses, so distances can be off.";
const SAME_AS_GARBAGE = "The food scraps days are taken to be the garbage days: the city's data doesn't give them.";
/** The environment ministry's system for the smaller counties */
const MINISTRY = [ROUGH, "Stops whose position isn't known are missing."];

const words = (text: string): string[] => text.split(" ");

export const CITIES: Record<CityId, City> = {
  taipei: {
    name: "台北市",
    file: "trash-collection-points",
    shape: "taipei",
    districts: words("中山區 中正區 信義區 內湖區 北投區 南港區 士林區 大同區 大安區 文山區 松山區 萬華區"),
    extent: [24.96, 25.18, 121.46, 121.64],
    notes: [NO_WEEKDAYS("Taipei")],
  },
  "new-taipei": {
    name: "新北市",
    file: "new-taipei-trash-collection-points",
    shape: "new-taipei",
    districts: words("三峽區 三芝區 三重區 中和區 五股區 八里區 土城區 坪林區 平溪區 新店區 新莊區 板橋區 林口區 樹林區 永和區 汐止區 泰山區 淡水區 深坑區 烏來區 瑞芳區 石碇區 石門區 萬里區 蘆洲區 貢寮區 金山區 雙溪區 鶯歌區"),
    extent: [24.77, 25.3, 121.28, 122.01],
    notes: [],
  },
  keelung: {
    name: "基隆市",
    file: "keelung-trash-collection-points",
    shape: "keelung",
    districts: words("七堵區 中山區 中正區 仁愛區 信義區 安樂區 暖暖區"),
    extent: [25.07, 25.17, 121.65, 121.81],
    notes: [SAME_AS_GARBAGE],
  },
  taoyuan: {
    name: "桃園市",
    file: "taoyuan-trash-collection-points",
    shape: "taoyuan",
    districts: words("中壢區 八德區 大園區 大溪區 復興區 平鎮區 新屋區 桃園區 楊梅區 蘆竹區 觀音區 龍潭區 龜山區"),
    extent: [24.63, 25.12, 120.98, 121.43],
    notes: [SAME_AS_GARBAGE],
  },
  hsinchu: {
    name: "新竹市",
    file: "hsinchu-trash-collection-points",
    shape: "hsinchu",
    districts: words("北區 東區 香山區"),
    extent: [24.71, 24.85, 120.88, 121.03],
    notes: [SAME_AS_GARBAGE],
  },
  "hsinchu-county": {
    name: "新竹縣",
    file: "hsinchu-county-trash-collection-points",
    shape: "ministry",
    districts: words("五峰鄉 北埔鄉 寶山鄉 尖石鄉 峨眉鄉 新埔鎮 新豐鄉 橫山鄉 湖口鄉 竹北市 竹東鎮 芎林鄉 關西鎮"),
    extent: [24.57, 24.94, 120.93, 121.35],
    notes: MINISTRY,
  },
  miaoli: {
    name: "苗栗縣",
    file: "miaoli-trash-collection-points",
    shape: "ministry",
    districts: words("三灣鄉 三義鄉 公館鄉 卓蘭鎮 南庄鄉 大湖鄉 後龍鎮 泰安鄉 獅潭鄉 竹南鎮 苑裡鎮 苗栗市 西湖鄉 通霄鎮 造橋鄉 銅鑼鄉 頭份市 頭屋鄉"),
    extent: [24.3, 24.74, 120.65, 121],
    notes: MINISTRY,
  },
  taichung: {
    name: "台中市",
    file: "taichung-trash-collection-points",
    shape: "taichung",
    districts: words("中區 北區 北屯區 南區 南屯區 后里區 和平區 外埔區 大安區 大甲區 大肚區 大里區 大雅區 太平區 新社區 東勢區 東區 梧棲區 沙鹿區 清水區 潭子區 烏日區 石岡區 神岡區 西區 西屯區 豐原區 霧峰區 龍井區"),
    extent: [24.01, 24.44, 120.49, 121.33],
    notes: ["When a truck comes to one place more than once on a day, only the first time for garbage and the first for recycling are in the data.", ROUGH],
  },
  changhua: {
    name: "彰化縣",
    file: "changhua-trash-collection-points",
    shape: "ministry",
    districts: words("二林鎮 二水鄉 伸港鄉 北斗鎮 和美鎮 員林市 埔心鄉 埔鹽鄉 埤頭鄉 大城鄉 大村鄉 彰化市 永靖鄉 溪州鄉 溪湖鎮 田中鎮 田尾鄉 社頭鄉 福興鄉 秀水鄉 竹塘鄉 線西鄉 芬園鄉 花壇鄉 芳苑鄉 鹿港鎮"),
    extent: [23.79, 24.18, 120.27, 120.67],
    notes: MINISTRY,
  },
  nantou: {
    name: "南投縣",
    file: "nantou-trash-collection-points",
    shape: "ministry",
    districts: words("中寮鄉 仁愛鄉 信義鄉 南投市 名間鄉 國姓鄉 埔里鎮 水里鄉 竹山鎮 草屯鎮 集集鎮 魚池鄉 鹿谷鄉"),
    extent: [23.67, 24.21, 120.62, 121.3],
    notes: MINISTRY,
  },
  yunlin: {
    name: "雲林縣",
    file: "yunlin-trash-collection-points",
    shape: "ministry",
    districts: words("二崙鄉 元長鄉 北港鎮 口湖鄉 古坑鄉 台西鄉 四湖鄉 土庫鎮 大埤鄉 崙背鄉 斗六市 斗南鎮 東勢鄉 林內鄉 水林鄉 莿桐鄉 虎尾鎮 褒忠鄉 西螺鎮 麥寮鄉"),
    extent: [23.51, 23.82, 120.15, 120.65],
    notes: MINISTRY,
  },
  "chiayi-city": {
    name: "嘉義市",
    file: "chiayi-city-trash-collection-points",
    shape: "ministry",
    // The ministry's system has one entry for the whole city
    districts: ["嘉義市"],
    extent: [23.44, 23.52, 120.4, 120.5],
    notes: MINISTRY,
  },
  "chiayi-county": {
    name: "嘉義縣",
    file: "chiayi-county-trash-collection-points",
    shape: "ministry",
    districts: words("中埔鄉 六腳鄉 大埔鄉 大林鎮 太保市 布袋鎮 新港鄉 朴子市 東石鄉 梅山鄉 民雄鄉 水上鄉 溪口鄉 番路鄉 竹崎鄉 義竹鄉 阿里山鄉 鹿草鄉"),
    extent: [23.25, 23.63, 120.14, 120.76],
    notes: MINISTRY,
  },
  tainan: {
    name: "台南市",
    file: "tainan-trash-collection-points",
    shape: "tainan",
    districts: words("七股區 下營區 中西區 仁德區 佳里區 六甲區 北區 北門區 南化區 南區 善化區 大內區 學甲區 安南區 安定區 安平區 官田區 將軍區 山上區 左鎮區 後壁區 新化區 新市區 新營區 東區 東山區 柳營區 楠西區 歸仁區 永康區 玉井區 白河區 西港區 關廟區 鹽水區 麻豆區 龍崎區"),
    extent: [22.89, 23.42, 120.07, 120.54],
    notes: [],
  },
  kaohsiung: {
    name: "高雄市",
    file: "kaohsiung-trash-collection-points",
    shape: "kaohsiung",
    districts: words("三民區 仁武區 內門區 六龜區 前金區 前鎮區 大寮區 大樹區 大社區 小港區 岡山區 左營區 彌陀區 新興區 旗山區 旗津區 杉林區 林園區 梓官區 楠梓區 橋頭區 永安區 湖內區 燕巢區 田寮區 甲仙區 美濃區 苓雅區 茄萣區 路竹區 阿蓮區 鳥松區 鳳山區 鹽埕區 鼓山區"),
    extent: [22.47, 23.12, 120.17, 120.71],
    notes: [NO_WEEKDAYS("Kaohsiung"), "Kaohsiung's data here has one time for a place, so other rounds can be missing. It has nothing about recycling or food scraps.", ROUGH],
  },
  pingtung: {
    name: "屏東縣",
    file: "pingtung-trash-collection-points",
    shape: "ministry",
    districts: words("三地門鄉 九如鄉 佳冬鄉 來義鄉 內埔鄉 南州鄉 屏東市 崁頂鄉 恆春鎮 新園鄉 新埤鄉 春日鄉 東港鎮 枋寮鄉 枋山鄉 林邊鄉 泰武鄉 滿州鄉 潮州鎮 牡丹鄉 獅子鄉 琉球鄉 瑪家鄉 竹田鄉 萬丹鄉 萬巒鄉 車城鄉 里港鄉 長治鄉 霧台鄉 高樹鄉 鹽埔鄉 麟洛鄉"),
    extent: [21.98, 22.88, 120.35, 120.9],
    notes: MINISTRY,
  },
  yilan: {
    name: "宜蘭縣",
    file: "yilan-trash-collection-points",
    shape: "yilan",
    districts: words("三星鄉 五結鄉 冬山鄉 南澳鄉 員山鄉 壯圍鄉 大同鄉 宜蘭市 礁溪鄉 羅東鎮 蘇澳鎮 頭城鎮"),
    extent: [24.32, 24.99, 121.38, 121.96],
    notes: [],
  },
  hualien: {
    name: "花蓮縣",
    file: "hualien-trash-collection-points",
    shape: "ministry",
    districts: words("光復鄉 卓溪鄉 吉安鄉 壽豐鄉 富里鄉 新城鄉 玉里鎮 瑞穗鄉 秀林鄉 花蓮市 萬榮鄉 豐濱鄉 鳳林鎮"),
    extent: [23.14, 24.32, 121.2, 121.75],
    notes: MINISTRY,
  },
  taitung: {
    name: "台東縣",
    file: "taitung-trash-collection-points",
    shape: "ministry",
    districts: words("卑南鄉 台東市 大武鄉 太麻里鄉 延平鄉 成功鎮 東河鄉 池上鄉 海端鄉 綠島鄉 蘭嶼鄉 達仁鄉 金峰鄉 長濱鄉 關山鎮 鹿野鄉"),
    extent: [22.07, 23.18, 120.85, 121.53],
    notes: MINISTRY,
  },
  penghu: {
    name: "澎湖縣",
    file: "penghu-trash-collection-points",
    shape: "ministry",
    districts: words("七美鄉 望安鄉 湖西鄉 白沙鄉 西嶼鄉 馬公市"),
    extent: [23.35, 23.66, 119.48, 119.68],
    notes: MINISTRY,
  },
  kinmen: {
    name: "金門縣",
    file: "kinmen-trash-collection-points",
    shape: "ministry",
    districts: words("烈嶼鄉 烏坵鄉 金城鎮 金寧鄉 金沙鎮 金湖鎮"),
    extent: [24.41, 24.5, 118.23, 118.47],
    notes: MINISTRY,
  },
  lienchiang: {
    name: "連江縣",
    file: "lienchiang-trash-collection-points",
    shape: "ministry",
    districts: words("北竿鄉 南竿鄉 東引鄉 莒光鄉"),
    extent: [25.96, 26.37, 119.91, 120.49],
    notes: MINISTRY,
  },
};

/** The cities whose stops can be around a position. New Taipei lies all around Taipei, so there can be several. */
export function citiesAt(lat: number, lng: number, metres: number): CityId[] {
  const up = metres / 111_000;
  const across = metres / 100_000;
  return CITY_IDS.filter((id) => {
    const [south, north, west, east] = CITIES[id].extent;
    return lat >= south - up && lat <= north + up && lng >= west - across && lng <= east + across;
  });
}
