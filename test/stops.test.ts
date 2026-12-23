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

  test("every district is found in its city", () => {
    for (const id of CITY_IDS) for (const district of CITIES[id].districts) expect(parse(`${CITIES[id].name}${district}範例路`), district).toMatchObject({ cities: [id], ...(id === "chiayi-city" ? {} : { district }), words: ["範例路"] });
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
