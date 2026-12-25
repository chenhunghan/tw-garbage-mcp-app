/** Reading a city's rows, finding stops by an address, and when the truck comes next. */
import { describe, expect, test } from "vitest";
import { CITIES, CITY_IDS, citiesAt } from "../src/cities.ts";
import { find, numbersApart, parse, searchable } from "../src/stops/find.ts";
import { daysOf, minutesOf, readStops, type Stop, Unreadable } from "../src/stops/read.ts";
import { nameDisagrees, nextOf, whichNight } from "../src/stops/schedule.ts";
import { sayDay, sayDays } from "../src/when.ts";
import { FILES } from "./emulator/samples.ts";

const stopsOf = (city: (typeof CITY_IDS)[number]): Stop[] => readStops(CITIES[city].shape, FILES[CITIES[city].file]!);
const stop = (all: Stop[], place: string): Stop => all.find((s) => s.place.includes(place))!;
const taiwan = (text: string): number => Date.parse(`${text}:00+08:00`);

describe("reading", () => {
  test("a stop of each shape", () => {
    expect(stopsOf("taipei")[0]).toEqual({ district: "士林區", village: "範例里", place: "範例北路1段8號前", route: "範例-2 第1車", order: 1, at: 990, until: 1000, lat: 25.095, lng: 121.525, days: [59, 59, 59] });
    expect(stopsOf("new-taipei")[0]).toEqual({ district: "板橋區", village: "樣本里", place: "範例路一段188巷口", route: "220901 甲路線下午", order: 1, at: 827, lat: 25.02, lng: 121.466, days: [59, daysOf("14"), 59] });
    expect(stopsOf("taichung")[3]).toMatchObject({ route: "900-XX", at: 1145, until: 1150, days: [59, 0, 0] });
    expect(stopsOf("kaohsiung")[0]).toMatchObject({ place: "範例三路23號", route: "XXX-3322", at: 1142, until: 1144, days: [59, 0, 0] });
    expect(stopsOf("keelung")[0]).toMatchObject({ at: 1055, until: 1056, order: 1 });
  });

  test("a departure that the city didn't give isn't told", () => {
    for (const s of [...stopsOf("changhua"), ...stopsOf("yilan")]) expect(s.until).toBeUndefined();
  });

  test("the district isn't said twice, and a position that can't be read is none", () => {
    expect(stop(stopsOf("changhua"), "範例路1號").place).toBe("範例路1號");
    expect(stop(stopsOf("taipei"), "壞掉路")).toMatchObject({ lat: NaN, lng: NaN });
  });

  test("times", () => {
    expect(["1630", "16:30", "0000", "2410", "9:00", "2460", "", undefined, "3100"].map(minutesOf)).toEqual([990, 990, 0, 1450, undefined, undefined, undefined, undefined, undefined]);
    expect(sayDays(daysOf("12456"))).toBe("Mon Tue Thu Fri Sat");
    expect(sayDays(daysOf("1234567"))).toBe("every day");
  });

  test("a time in the night on an evening route is marked, a route that starts at 4 or goes on past midnight isn't", () => {
    expect(stopsOf("yilan").filter((s) => s.odd).map((s) => s.place)).toEqual(["範例五路265巷143號"]);
    for (const city of ["changhua", "chiayi-city", "taipei"] as const) expect(stopsOf(city).some((s) => s.odd), city).toBe(false);
  });

  test("a file that isn't what we know is refused", () => {
    for (const bad of ["<html>", "{}", "[]", '[{"a":1},{"b":2}]', '{"result":{}}', "null"]) expect(() => readStops("taichung", bad), bad).toThrow(Unreadable);
    // A few rows that can't be read don't spoil the others
    const rows = [...(JSON.parse(FILES[CITIES.keelung.file]!) as object[]), { location: "x" }, null];
    expect(readStops("keelung", JSON.stringify(rows))).toHaveLength(2);
  });
});

describe("an address", () => {
  test.each([
    ["新北市板橋區範例路一段188巷5號", ["new-taipei"], "板橋區", ["範例路1段188巷5號"]],
    ["臺北市 士林區 範例北路１段８號", ["taipei"], "士林區", ["範例北路1段8號"]],
    ["11149台北市士林區範例北路", ["taipei"], "士林區", ["範例北路"]],
    ["板橋範例路", ["new-taipei"], "板橋區", ["範例路"]],
    ["中山北路二段", [], undefined, ["中山北路2段"]],
    ["桃園區中正路", ["taoyuan"], "桃園區", ["中正路"]],
    ["彰化市中正路", ["changhua"], "彰化市", ["中正路"]],
    ["台中路一段", [], undefined, ["台中路1段"]],
    ["中山區範例路", ["taipei", "keelung"], "中山區", ["範例路"]],
    ["新竹光復路", ["hsinchu", "hsinchu-county"], undefined, ["光復路"]],
    ["新竹市東區光復路", ["hsinchu"], "東區", ["光復路"]],
    ["嘉義市西區中央路309號", ["chiayi-city"], undefined, ["中央路309號"]],
    ["台北市中山里5鄰中山北路2段15號", ["taipei"], undefined, ["中山里", "中山北路2段15號"]],
    ["八里區八里區中山路", ["new-taipei"], "八里區", ["中山路"]],
    ["馬祖", ["lienchiang"], undefined, []],
    // Roads that start like a district or a city, and districts that start like a road or a village
    ["高雄市三民二路23號", ["kaohsiung"], undefined, ["三民二路23號"]],
    ["基隆中山一路5號", ["keelung"], undefined, ["中山一路5號"]],
    ["花蓮一街5號", ["hualien"], "花蓮市", ["花蓮一街5號"]],
    ["民生一路5號", [], undefined, ["民生一路5號"]],
    ["高雄路竹區中山路5號", ["kaohsiung"], "路竹區", ["中山路5號"]],
    ["高雄路竹中山路5號", ["kaohsiung"], "路竹區", ["中山路5號"]],
    ["里港里港路5號", ["pingtung"], "里港鄉", ["里港路5號"]],
    ["板橋大觀路一段28號", ["new-taipei"], "板橋區", ["大觀路1段28號"]],
    ["左營大路5號", [], undefined, ["左營大路5號"]],
    ["新竹市北大路5號", ["hsinchu"], undefined, ["北大路5號"]],
    ["板橋市文化路", ["new-taipei"], "板橋區", ["文化路"]],
    ["仁愛仁和路5號", ["keelung", "nantou"], "仁愛區", ["仁和路5號"]],
    ["台北101", ["taipei"], undefined, ["台北101"]],
    ["新北市板橋站", ["new-taipei"], "板橋區", ["板橋站"]],
    ["台北市大安區 106", ["taipei"], "大安區", []],
    ["", [], undefined, []],
  ])("%s", (text, cities, district, words) => {
    const asked = parse(text);
    expect([asked.cities, asked.district, asked.words]).toEqual([cities, district, words]);
  });

  test("the city that was said helps, and one in the address counts more", () => {
    expect(parse("中山區範例路", "keelung")).toMatchObject({ cities: ["keelung"], district: "中山區" });
    expect(parse("新竹光復路", "hsinchu-county").cities).toEqual(["hsinchu-county"]);
    expect(parse("台北市範例路", "keelung").cities).toEqual(["taipei"]);
  });

  test("a name that only starts like a district is a guess, unless the city was said", () => {
    for (const name of ["永安市場", "和平醫院", "仁愛國小", "成功新村", "板橋車站", "鼓山一路", "花蓮一街5號"]) expect([parse(name).guess, parse(name, parse(name).cities[0]!).guess], name).toEqual([true, undefined]);
    for (const address of ["永安區市場", "板橋範例路", "板橋 車站", "台北車站", "高雄永安市場"]) expect(parse(address).guess, address).toBeUndefined();
  });

  test("every district is found in its city", () => {
    for (const id of CITY_IDS)
      for (const district of CITIES[id].districts) {
        const found = { cities: [id], ...(id === "chiayi-city" ? {} : { district }), words: ["範例路"] };
        expect(parse(`${CITIES[id].name}${district}範例路`), district).toMatchObject(found);
        if (id === "chiayi-city") continue;
        // Without 市 and 區, too
        for (const text of [`${CITIES[id].name.slice(0, -1)}${district}範例路`, `${CITIES[id].name}${district.length > 2 ? district.slice(0, -1) : district}範例路`]) expect(parse(text, id), text).toMatchObject(found);
      }
  });
});

describe("finding", () => {
  const all = stopsOf("new-taipei");
  const texts = all.map(searchable);
  const at = (text: string) => {
    const { at: found, instead } = find(all, texts, parse(text, "new-taipei"));
    return { places: [...new Set(found.map((i) => all[i]!.place))], instead };
  };

  test("as it's written, whatever the digits look like", () => {
    expect(at("板橋區範例路1段188巷11弄62號")).toEqual({ places: ["範例路一段188巷11弄62號"], instead: undefined });
  });
  test("made shorter step by step, and it says so", () => {
    expect(at("板橋區範例路一段188巷7弄3號")).toEqual({ places: ["範例路一段188巷口", "範例路一段188巷11弄62號"], instead: "板橋區 範例路1段188巷" });
    expect(at("板橋區範例路一段300號")).toMatchObject({ instead: "板橋區 範例路1段" });
  });
  test("in the whole city when the district was wrong", () => {
    expect(at("板橋區樣品街5號")).toEqual({ places: ["樣品街5號"], instead: "樣品街5號" });
  });
  /** The same, among invented stops of one district */
  const among = (places: string[], text: string) => {
    const some = places.map((place): Stop => ({ ...all[0]!, district: "三民區", village: "範例里", place }));
    const { at: found, instead, maybe } = find(some, some.map(searchable), parse(text, "kaohsiung"));
    return { places: found.map((i) => `${some[i]!.place}${maybe?.has(i) ? "?" : ""}`), instead };
  };
  test("every stop by its own address, in the ways that people write it", () => {
    for (const id of CITY_IDS.filter((c) => FILES[CITIES[c].file])) {
      const stops = stopsOf(id);
      const city = CITIES[id].name;
      const short = (name: string) => (name.length > 2 ? name.slice(0, -1) : name);
      for (const s of stops) {
        for (const text of [`${city}${s.district}${s.place}`, `${city}${s.place}`, `${s.district}${s.place}`, `${short(city)}${short(s.district)}${s.place}`, `${short(s.district)}${s.place}`, `${city.replace("台", "臺")} ${s.district} ${s.place}`, `${city}${s.district}${s.village}${s.place}`, `100${city}${s.district}${s.place}`]) {
          const { at: found, instead, maybe } = find(stops, stops.map(searchable), parse(text, id));
          expect([found.map((i) => stops[i]!.place), instead, maybe], text).toEqual([expect.arrayContaining([s.place]), undefined, undefined]);
        }
      }
    }
  });
  test("a road isn't taken for another one whose name ends or goes on like it", () => {
    expect(among(["建國二路23號", "三民二路21號"], "高雄市三民二路23號")).toEqual({ places: ["三民二路21號"], instead: "三民二路" });
    expect(among(["新民生路5號", "民生路7號"], "三民區民生路")).toEqual({ places: ["新民生路5號?", "民生路7號"], instead: undefined });
    // The very number is only on the other road: both are told, and that neither is it
    expect(among(["新民生路5號", "民生路7號"], "三民區民生路5號")).toEqual({ places: ["新民生路5號?", "民生路7號"], instead: "三民區 民生路" });
    expect(among(["新民生路5號", "民生社區"], "三民區民生路5號")).toEqual({ places: ["新民生路5號"], instead: "三民區 民生路" });
    // Right after a crossing, a village or the district's own name it's still that road
    for (const place of ["中山路民生路口", "7-11(民生路)", "近民生路", "三民民生路5號"]) expect(among([place], "三民區民生路"), place).toEqual({ places: [place], instead: undefined });
  });
  test("a number isn't taken for a part of another one", () => {
    expect(among(["東港村-樣品路112號"], "三民區東港村5鄰12號")).toEqual({ places: ["東港村-樣品路112號"], instead: "三民區 東港村" });
    expect(among(["東港村5鄰12號"], "三民區東港村5鄰12號")).toEqual({ places: ["東港村5鄰12號"], instead: undefined });
    // The same number, but on a road or a lane that wasn't asked for
    expect(among(["東港村-樣品路12號"], "三民區東港村5鄰12號").instead).toBe("三民區 東港村 12號");
    expect(among(["範例路5巷12號"], "三民區範例路 12號").instead).toBe("三民區 範例路 12號");
    for (const place of ["範例路100號", "範例路1段5號", "範例路1之2號", "範例路1巷口"]) expect(among([place], "三民區範例路1"), place).toEqual({ places: [place], instead: "三民區 範例路" });
    expect(among(["範例路1號前", "範例路10號"], "三民區範例路1")).toEqual({ places: ["範例路1號前"], instead: undefined });
  });
  test("a name that starts like the district is looked for whole first", () => {
    expect(among(["三民國小前", "樣品國小前"], "高雄市三民國小")).toEqual({ places: ["三民國小前"], instead: undefined });
    expect(among(["樣品國小前"], "高雄市三民國小")).toEqual({ places: ["樣品國小前"], instead: "三民區 國小" });
    expect(among(["車站前", "樣品車站"], "高雄市三民車站")).toEqual({ places: ["車站前", "樣品車站?"], instead: undefined });
    expect(among(["停車場", "松仁路101號"], "高雄101").places).toEqual([]);
    expect(among(["停車場"], "高雄市場").places).toEqual([]);
  });
  test("nothing rather than anything", () => {
    expect(at("板橋區無此路5號")).toEqual({ places: [], instead: undefined });
  });
  test("the nearest house numbers on the same road", () => {
    const apart = numbersApart(parse("板橋區範例路一段120號"))!;
    expect(["範例路1段100號", "範例路1段188巷口", "樣品街120號", "範例路1段"].map(apart)).toEqual([20, 68, Infinity, Infinity]);
    expect(numbersApart(parse("板橋區範例路"))).toBeUndefined();
  });
  test("a position finds the cities around it, and none in the sea", () => {
    expect(citiesAt(25.03, 121.56, 3000)).toEqual(["taipei", "new-taipei"]);
    expect(citiesAt(23.0, 119.0, 3000)).toEqual([]);
  });
});

describe("the next time", () => {
  const next = (s: Stop, moment: string) => {
    const n = nextOf(s, taiwan(moment));
    return n && [sayDay(n.day), n.at, n.inMinutes, n.kinds.length];
  };
  const evening = stop(stopsOf("taipei"), "範例北路1段8號"); // 16:30-16:40

  test("today, later, and past Taipei's Wednesday and Sunday", () => {
    expect(next(evening, "2026-12-24T16:00")).toEqual(["Thu 24 Dec", 990, 30, 3]);
    expect(next(evening, "2026-12-24T16:35")).toEqual(["Thu 24 Dec", 990, -5, 3]);
    expect(next(evening, "2026-12-24T16:41")).toEqual(["Fri 25 Dec", 990, 1429, 3]);
    // Tuesday evening leads to Thursday, Saturday evening to Monday, over the new year too
    expect(next(evening, "2026-12-22T20:00")?.[0]).toBe("Thu 24 Dec");
    expect(next(evening, "2026-12-26T20:00")?.[0]).toBe("Mon 28 Dec");
    expect(next(evening, "2026-12-31T20:00")?.[0]).toBe("Fri 1 Jan");
  });

  test("after midnight it's the day before that counts", () => {
    const late = stop(stopsOf("taipei"), "樣品路16號"); // 24:11-24:13
    // Sunday 00:05: Saturday's round is still out. Wednesday 00:05: Tuesday's
    expect(next(late, "2026-12-27T00:05")).toEqual(["Sun 27 Dec", 11, 6, 3]);
    expect(next(late, "2026-12-23T00:12")).toEqual(["Wed 23 Dec", 11, -1, 3]);
    // Thursday 00:05 is Wednesday's night, and there's no round on Wednesday
    expect(next(late, "2026-12-24T00:05")?.[0]).toBe("Fri 25 Dec");
    // One that comes just before midnight and stays past it
    const over = stop(stopsOf("taipei"), "樣品路113號"); // 23:50-24:10
    expect(next(over, "2026-12-27T00:05")).toEqual(["Sat 26 Dec", 1430, -15, 3]);
  });

  test("only what was asked for", () => {
    const afternoon = stop(stopsOf("new-taipei"), "188巷口"); // recycling on Monday and Thursday
    expect(nextOf(afternoon, taiwan("2026-12-24T18:00"), ["recycling"])).toMatchObject({ inMinutes: 5507, kinds: ["recycling"] });
    expect(nextOf(stop(stopsOf("kaohsiung"), "23號"), taiwan("2026-12-24T18:00"), ["recycling"])).toBeUndefined();
  });

  test("none is worked out where the data leaves it open", () => {
    expect(nextOf(stop(stopsOf("yilan"), "143號"), taiwan("2026-12-24T12:00"))).toBeUndefined();
    const night = stop(stopsOf("chiayi-city"), "中央路");
    expect([whichNight(night), next(night, "2026-12-24T12:00")]).toEqual([true, undefined]);
    expect(next(stop(stopsOf("taipei"), "山坡路"), "2026-12-24T12:00")).toBeUndefined();
  });

  test("days in a stop's name", () => {
    const named = (place: string, days: string) => nameDisagrees({ ...evening, place, days: [daysOf(days), 0, 0] });
    for (const [place, days] of [["山坡路(週一、週五收運)", "12456"], ["中正路(週二四六清運)", "12456"], ["仁慈街(星期六不進)", "1245"], ["政大街(週二、週五無收運)", "146"], ["大成街(星期一加收)", "1"], ["惠民街(每週二,五回收車)", "12456"], ["北宜路(週1、5收)", "1"], ["糧食局(每週6、國定假日停收)", "1245"]] as const) expect(named(place, days), place).toBe(true);
    for (const [place, days] of [["新五路【每週二、四、六收運】", "246"], ["國際路(星期二,五)", "25"], ["溫泉路(每週一、二、四、五、六收運)", "12456"], ["周厝路1號", "12456"], ["一六街", "12456"], ["中周3號旁", "12456"]] as const) expect(named(place, days), place).toBe(false);
  });
});
