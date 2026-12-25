/** What the tools answer, with the clock where the test wants it. */
import { describe, expect, test } from "vitest";
import { Answers, type Where } from "../src/answers.ts";
import { Files } from "../src/data/files.ts";
import { send } from "../src/data/send.ts";
import { Live } from "../src/live.ts";
import { NEW_TAIPEI, TAICHUNG } from "./emulator/hosts.ts";
import { truckIn } from "./emulator/samples.ts";
import { fakeHosts, memory } from "./support/setup.ts";

/** Rows in the place of a city's file */
const rows = (city: "kaohsiung" | "tainan", all: { district: string; place: string; at?: string; village?: string; lat?: string; lng?: string; route?: string; seq?: number }[]): string =>
  JSON.stringify(all.map(({ district, place, at = "1700", village = "", lat = "22.6400", lng = "120.3000", route = "A", seq = 1 }) => ({ [city === "kaohsiung" ? "area" : "district"]: district, village, route, seq, location: place, arrivalTime: at, latitude: lat, longitude: lng, collectionType: "garbage", garbageDays: "12456" })));

async function setup(moment = "2026-12-24T18:45") {
  const hosts = await fakeHosts();
  const clock = { now: Date.parse(`${moment}:00+08:00`) };
  const { kept, database } = memory(() => clock.now);
  const answers = new Answers(new Files(kept, database, send, (run) => run()), new Live(kept, send));
  return { hosts, clock, answers, near: (place: string, more: Where & { limit?: number; what?: "recycling" | "garbage" } = {}) => answers.near({ place, ...more }) };
}

describe("when the truck comes", () => {
  test("a place that two trucks come to, with today, the next time, and what each takes", async () => {
    const { near } = await setup("2026-12-24T12:00");
    expect(await near("新北市板橋區範例路一段188巷11弄62號")).toBe(`Now it's Thu 24 Dec 2026 12:00 in Taiwan.

"範例路一段188巷11弄62號", 新北市 "板橋區 樣本里"
- 13:50, route "220901 甲路線下午": garbage and food scraps Mon Tue Thu Fri Sat, recycling Mon Thu. Next: today 13:50, in 110 min (garbage, recycling and food scraps).
- 18:50, route "220902 甲路線晚上": garbage, recycling and food scraps Mon Tue Thu Fri Sat. Next: today 18:50.

These times are the plan, not where the truck is. Holidays and typhoons change them, and the city announces that.

Data: 新北市's open data through garbage.yukai.dev, compared with the city's on Mon 21 Dec 2026, last changed Mon 14 Dec 2026.`);
  });

  test("the truck of the route, when the plan has it there around now", async () => {
    const { hosts, clock, near } = await setup();
    hosts.trucks[NEW_TAIPEI] = [truckIn("new-taipei", { at: clock.now - 130_000, lat: 25.0191, lng: 121.464 })];
    const text = await near("板橋區範例路一段188巷11弄62號");
    expect(text).toContain("Today's time has passed. Next: tomorrow, Fri 25 Dec, 13:50 (garbage and food scraps).\n- 18:50");
    expect(text).toMatch(/Next: today 18:50, in 5 min\.\n  Live: "XXX-0001" reported 2 min ago near "新北市板橋區範例路一段100號", about 340 m from this stop in a straight line\. That's at or near its stop "範例路一段100號", where the plan has it at 18:40\./);
    // One old report is as good as none
    clock.now += 10 * 60_000;
    expect(await near("板橋區範例路一段188巷11弄62號")).toContain("Live: no truck on this route has reported in the last 10 minutes. That doesn't mean that it won't come.");
  });

  test("a stop without a position has no distance to its truck", async () => {
    const { hosts, clock, near } = await setup();
    const file = hosts.files["new-taipei-trash-collection-points"]!;
    hosts.files["new-taipei-trash-collection-points"] = JSON.stringify((JSON.parse(file) as { name: string }[]).map((r) => (r.name === "範例路一段100號" ? { ...r, latitude: "" } : r)));
    hosts.trucks[NEW_TAIPEI] = [truckIn("new-taipei", { at: clock.now, lat: 25.02, lng: 121.466 })];
    expect(await near("板橋區範例路一段100號")).toMatch(/Live: "XXX-0001" reported less than a minute ago near "新北市板橋區範例路一段100號"\. That's at or near its stop "範例路一段188巷口"/);
  });

  test("nothing is asked of the live service when no truck is due", async () => {
    const { hosts, near } = await setup("2026-12-24T10:00");
    await near("板橋區範例路一段188巷口");
    await near("台中市中區範例路一段143號");
    expect(hosts.asked).not.toContain(NEW_TAIPEI);
    expect(hosts.asked).not.toContain(TAICHUNG);
  });

  test("the plan is still told when the live service doesn't answer", async () => {
    const { hosts, near } = await setup("2026-12-24T15:20");
    hosts.instead = (h) => (h.host === TAICHUNG ? "hang up" : undefined);
    const text = await near("台中市中區範例路一段143號");
    expect(text).toContain("- 15:25, route \"900-XX\": garbage Mon Tue Thu Fri Sat, recycling Mon Thu Sat. Next: today 15:25, in 5 min (garbage and recycling).");
    expect(text).toContain("No live positions: 台中市's service didn't answer. It may answer only inside Taiwan: it didn't from abroad when this program was made. It's asked again after 15:35.");
    expect(text).toContain("only the first time for garbage and the first for recycling are in the data");
  });

  test("an answer to another address than the one asked for says so, the nearest number first", async () => {
    const { near } = await setup();
    const text = await near("新北市板橋區範例路一段110號");
    expect(text).toContain('Nothing in the data is written like "新北市板橋區範例路一段110號". These were found with "板橋區 範例路1段", so check that it\'s the right place. The nearest house numbers come first.');
    expect(text.indexOf("100號")).toBeLessThan(text.indexOf("188巷口"));
    expect(await near("新北市板橋區範例路一段110號", { limit: 1 })).toContain("2 more places not shown.");
  });

  test("Taipei and Kaohsiung: the days are a rule, and it's said", async () => {
    const { near } = await setup("2026-12-23T12:00");
    expect(await near("台北市士林區範例北路一段8號前")).toMatch(/- 16:30-16:40, route "範例-2 第1車": .+ Mon Tue Thu Fri Sat\. Not today\. Next: tomorrow, Thu 24 Dec, 16:30\.[^]+Taipei's data has no weekdays\. The days here are the citywide rule: no collection on Wednesday and Sunday\.[^]+There are no live positions for 台北市/);
    expect(await near("高雄市三民區範例三路23號")).toMatch(/garbage Mon Tue Thu Fri Sat\. Not today\.[^]+has one time for a place, so other rounds can be missing\. It has nothing about recycling or food scraps\. Positions were looked up/);
    expect(await near("高雄市三民區範例三路23號", { what: "recycling" })).toContain("The stops there have no days for recycling.");
  });

  test("after midnight", async () => {
    const { clock, near } = await setup("2026-12-26T22:00");
    const place = "台北市士林區樣品路16號對面";
    expect(await near(place)).toContain("- 00:11-00:13 after midnight, route \"範例-2 第3車\": garbage, recycling and food scraps the night after Mon Tue Thu Fri Sat. Next: tonight after midnight, Sun 27 Dec, 00:11.");
    clock.now += 131 * 60_000;
    expect(await near(place)).toContain("Next: the plan has it there now, until 00:13.");
  });

  test("a time or a day that can't be known isn't made up", async () => {
    const { near } = await setup("2026-12-24T12:00");
    expect(await near("宜蘭縣三星鄉範例五路265巷143號")).toContain("The time 00:00 doesn't fit the rest of its route, so it's a gap or a slip in the data. The real time isn't known.");
    expect(await near("嘉義市中央路309號")).toContain("the data doesn't say if it's the night before or after the day it names. No next date is worked out.");
    expect(await near("台北市山坡路61巷30號")).toContain("Its name has days or exceptions of its own: go by those, not by the days here.");
    expect(await near("新北市坪林區樣品街7號")).toContain("The stops there have no days for");
    for (const text of [await near("宜蘭縣三星鄉範例五路265巷143號"), await near("嘉義市中央路309號")]) expect(text).not.toContain("Next:");
  });

  test("by coordinates, in every city around, the nearest first", async () => {
    const { hosts, answers } = await setup();
    hosts.files["new-taipei-trash-collection-points"] = hosts.files["new-taipei-trash-collection-points"]!.replace("121.7100", "121.5262").replace("24.9370", "25.0950").replace('"garbageDays":""', '"garbageDays":"3"');
    const text = await answers.near({ latitude: 25.095, longitude: 121.5251 });
    expect([...text.matchAll(/^"(.+?)".* (about .+) away$/gm)].map((m) => [m[1], m[2]])).toEqual([["範例北路1段8號前", "about 10 m"], ["樣品街7號", "about 110 m"], ["範例北路1段40號", "about 130 m"]]);
    expect(await answers.near({ latitude: 25.1, longitude: 121.5251, radius: 100 })).toContain("No stop is within 100 m. This is the nearest.\n\n\"範例北路1段40號\"");
    await expect(answers.near({ latitude: 25.1 })).rejects.toThrow("both latitude and longitude");
    await expect(answers.near({ latitude: 23, longitude: 119 })).rejects.toThrow("isn't near any stop in Taiwan");
  });

  test("the words beside a position don't lead to another city", async () => {
    const { hosts, answers } = await setup();
    hosts.files["kaohsiung-trash-collection-points"] = rows("kaohsiung", [{ district: "永安區", place: "樣品路1號" }]);
    // 中山區 is in Taipei too, and 永安市場 is a station in New Taipei
    expect(await answers.near({ place: "中山區範例路1號", latitude: 25.13, longitude: 121.74 })).toContain('"範例路1號", 基隆市 "中山區", about 10 m away');
    expect(await answers.near({ place: "永安市場", latitude: 25.02, longitude: 121.466 })).toContain('"範例路一段188巷口", 新北市');
    expect(await answers.near({ city: "taipei", latitude: 25.13, longitude: 121.74 })).toContain("The data has no stop within 3 km of there (台北市).");
  });

  test("places of one name are told apart, and two trucks at one of them together", async () => {
    const { hosts, answers, near } = await setup();
    const place = "活動中心前";
    const file = (second: object) => rows("tainan", [{ district: "南區", place, village: "甲里", lat: "22.9600", lng: "120.1800" }, { district: "南區", place, village: "甲里", at: "1930", ...second }]);
    const blocks = (text: string) => text.split("\n\n").filter((b) => b.startsWith(`"${place}"`));
    hosts.files["tainan-trash-collection-points"] = file({ village: "乙里", lat: "22.9605", lng: "120.1800" });
    hosts.dates["tainan"] = hosts.dates["yilan"];
    expect(blocks(await near("台南市南區活動中心"))).toEqual([expect.stringMatching(/"南區 甲里"\n- 17:00[^]*\n- 19:30/)]);
    for (const [second, title] of [
      [{ village: "乙里", lat: "22.9780", lng: "120.1900" }, '"活動中心前", 台南市 "南區 乙里"\n- 19:30'],
      [{ village: "乙里", lat: "", lng: "" }, '"活動中心前", 台南市 "南區 乙里"\n- 19:30'],
      [{ lat: "22.9780", lng: "120.1900" }, '"活動中心前", 台南市 "南區 甲里", at 22.97800, 120.19000\n- 19:30'],
    ] as const) {
      const other = await setup();
      other.hosts.files["tainan-trash-collection-points"] = file(second);
      const told = blocks(await other.near("台南市南區活動中心"));
      expect(told).toEqual([expect.not.stringContaining("19:30"), expect.stringContaining(title)]);
    }
    const far = await setup();
    far.hosts.files["tainan-trash-collection-points"] = file({ village: "乙里", lat: "22.9780", lng: "120.1900" });
    expect(await far.answers.near({ latitude: 22.9565, longitude: 120.18 })).not.toContain("19:30");
    expect(await answers.near({ latitude: 22.96, longitude: 120.18 })).toContain("19:30");
  });

  test("another road than the one asked for is never told as if it were that one", async () => {
    const { hosts, near } = await setup();
    hosts.files["kaohsiung-trash-collection-points"] = rows("kaohsiung", [{ district: "鼓山區", place: "臨海一路23號" }, { district: "鼓山區", place: "鼓山一路20號" }, { district: "鳳山區", place: "新民生路5號", at: "1600" }, { district: "鳳山區", place: "民生路7號" }]);
    expect(await near("高雄市鼓山一路")).not.toContain("臨海一路");
    expect(await near("高雄市鼓山一路23號")).toMatch(/Nothing in the data is written like "高雄市鼓山一路23號"\. These were found with "鼓山一路"[^]+"鼓山一路20號"/);
    expect(await near("鳳山民生路")).toMatch(/Taiwan\.\n\n"民生路7號", 高雄市 "鳳山區"\n[^]+"新民生路5號", 高雄市 "鳳山區", maybe another place with a similar name\n/);
    expect(await near("鳳山民生路5號")).toMatch(/Nothing in the data is written like[^]+"新民生路5號", 高雄市 "鳳山區", maybe another place[^]+"民生路7號", 高雄市 "鳳山區"\n/);
  });

  test("a name that's only the end of a longer one isn't told as the one asked for", async () => {
    const { hosts, near } = await setup();
    hosts.files["kaohsiung-trash-collection-points"] = rows("kaohsiung", [{ district: "鼓山區", place: "新鼓山國小前" }, { district: "鼓山區", place: "捷運鼓山國小站", at: "1800" }]);
    expect(await near("高雄鼓山國小")).toMatch(/"捷運鼓山國小站", 高雄市 "鼓山區"\n[^]+"新鼓山國小前", 高雄市 "鼓山區", maybe another place with a similar name\n/);
  });

  test("two places of one name stay apart, also when a third row of that name has no position", async () => {
    const { hosts, near } = await setup();
    const hall = { district: "鼓山區", place: "樣品活動中心", village: "樣品里" };
    hosts.files["kaohsiung-trash-collection-points"] = rows("kaohsiung", [{ ...hall, lat: "", lng: "", at: "1600" }, { ...hall, lat: "22.6400" }, { ...hall, lat: "22.6900", at: "1800" }]);
    expect((await near("高雄市鼓山區樣品活動中心")).match(/^"樣品活動中心"/gm)).toHaveLength(2);
  });

  test("without a city, a name that starts like a district is only told there with a warning, or it asks", async () => {
    const { hosts, near } = await setup();
    hosts.files["kaohsiung-trash-collection-points"] = rows("kaohsiung", [{ district: "永安區", place: "樣品市場前" }, { district: "永安區", place: "市場前" }, { district: "路竹區", place: "路竹火車站前" }]);
    await expect(near("永安市場")).rejects.toThrow('Which city or county is "永安市場" in? "永安" is a district in 高雄市, but this can be a place somewhere else. Say it with `city`');
    await expect(near("仁愛國小")).rejects.toThrow('"仁愛" is a district in 基隆市 and 南投縣, but');
    // Said with its city, what's left of the name is enough
    expect(await near("高雄永安市場")).toContain('"市場前"');
    expect(await near("路竹火車站")).toMatch(/No city was said, so this is "路竹火車站" in "路竹區", 高雄市\. If another is meant, say the city with `city`\.\n\n"路竹火車站前"/);
    expect(await near("高雄路竹火車站")).not.toContain("No city was said");
  });

  test("a road that's named after its district is found without the city, but not another road", async () => {
    const { hosts, near } = await setup();
    hosts.files["kaohsiung-trash-collection-points"] = rows("kaohsiung", [{ district: "鼓山區", place: "鼓山一路20號" }, { district: "鼓山區", place: "臨海二路23號" }, { district: "新興區", place: "中山一路5號" }]);
    expect(await near("鼓山一路")).toMatch(/No city was said, so this is "鼓山一路" in "鼓山區", 高雄市\.[^]+\n\n"鼓山一路20號"/);
    await expect(near("鼓山二路23號")).rejects.toThrow('"鼓山" is a district in 高雄市, but this can be a place somewhere else.');
    await expect(near("中山一路5號")).rejects.toThrow('"中山" is a district in 台北市 and 基隆市, but');
  });

  test.each([
    ["新北市", "new-taipei-trash-collection-points", { latitude: 25.095, longitude: 121.5251 }, "範例北路1段8號前"],
    // Taipei's is asked for first
    ["台北市", "trash-collection-points", { latitude: 25.02, longitude: 121.466 }, "範例路一段188巷口"],
  ])("one city that can't be had doesn't hide the others: %s", async (name, file, where, place) => {
    const { hosts, clock, answers } = await setup();
    delete hosts.files[file];
    for (let i = 0; i < 2; i++) {
      expect(await answers.near(where)).toMatch(new RegExp(`${name} is missing here: The stops come from[^]+"${place}"`));
      clock.now += 3_600_000;
    }
    // Whether it has a stop there isn't known
    expect(await answers.near({ latitude: 24.97, longitude: 121.47 })).toMatch(new RegExp(`The data has no stop within 3 km of there \\((?![^)]*${name}).+\\)\\. ${name} is missing here`));
  });

  test("when no city around can be had, it isn't said that there's no stop", async () => {
    const { hosts, answers } = await setup();
    hosts.instead = () => "hang up";
    expect(await answers.near({ latitude: 25.02, longitude: 121.466 })).toMatch(/Taiwan\.\n\n台北市 is missing here: The stops come from [^]+ It didn't answer\. Try again in a few minutes\. 新北市 is missing here/);
  });

  test("asks back when it isn't clear where", async () => {
    const { hosts, near } = await setup();
    for (const [place, said] of [["範例路5號", "Which city or county"], ["中山區範例路", "That can be in 台北市 and 基隆市."], ["新竹範例路", "That can be in 新竹市 and 新竹縣."], ["板橋區", 'That\'s all of "板橋區"'], ["", "Give a place"]] as const) await expect(near(place), place).rejects.toThrow(said);
    expect(hosts.heard).toEqual([]);
    expect(await near("新北市三峽區範例路")).toContain('The data has no stops at all in "三峽區", 新北市. That doesn\'t mean that no truck comes there');
    expect(await near("新北市板橋區無此路")).toContain('No stop was found in 新北市 for "板橋區 無此路"');
  });

  test("an old copy says that it's old", async () => {
    const { hosts, clock, near } = await setup();
    await near("基隆市中山區範例路1號");
    clock.now += 72 * 3_600_000;
    hosts.instead = () => "hang up";
    expect(await near("基隆市中山區範例路1號")).toContain("compared with the city's on Mon 21 Dec 2026, last changed Mon 14 Dec 2026. It may be out of date. The stops come from garbage.yukai.dev. It didn't answer. It's asked again in an hour.");
  });
});

describe("a route", () => {
  test("in the order the truck comes, with its live position", async () => {
    const { hosts, clock, answers } = await setup();
    hosts.trucks[NEW_TAIPEI] = [truckIn("new-taipei", { at: clock.now, lat: 25.02, lng: 121.466 })];
    expect(await answers.route({ city: "new-taipei", route: "220902" })).toMatch(/Route "220902 甲路線晚上", 新北市 "板橋區", today, Thu 24 Dec: 3 stops\.\n\nLive: "XXX-0001" reported less than a minute ago near ".+"\. That's at or near its stop "範例路一段188巷口", where the plan has it at 18:47\.\n\nCollected: garbage, recycling and food scraps\.\n\n18:40 "範例路一段100號"\n18:47 "範例路一段188巷口"\n18:50 "範例路一段188巷11弄62號"\n/);
  });

  test("with several runs a day, on the day asked for", async () => {
    const { answers } = await setup();
    const on = async (day: "Wed" | "Fri", after?: string) => /stops?[^\n]*\.\n\n([^]+?)\n\nThese/.exec(await answers.route({ city: "taichung", route: "900-xx", day, ...(after && { after }) }))?.[1];
    expect(await on("Wed")).toBe('Collected: recycling.\n\n07:00 "範例路一段143號"');
    expect(await on("Fri")).toBe('Collected: garbage.\n\n15:25 "範例路一段143號"\n15:35 "範例路一段81號"\n19:05-19:10 "樣品路二段9號"');
    expect(await on("Fri", "16:00")).toBe('Collected: garbage.\n\n19:05-19:10 "樣品路二段9號"');
    expect(await answers.route({ city: "taichung", route: "900-XX", day: "Fri", after: "16:00" })).toContain("on Fri 25 Dec: 3 stops, 1 of them from 16:00 on.");
    expect(await answers.route({ city: "taichung", route: "900-XX", day: "Sun" })).toContain("on Sun 27 Dec: no collection on that day.");
  });

  test("after midnight, last night's round while it's still out", async () => {
    const { clock, answers } = await setup("2026-12-23T00:05");
    const route = (more: { day?: "Wed" | "Thu"; after?: string } = {}) => answers.route({ city: "taipei", route: "範例-2 第3車", ...more });
    // Wednesday has no collection, but Tuesday's truck comes at 24:11
    expect(await route()).toMatch(/last night's round, which is still out, Tue 22 Dec: 2 stops\.\n\nCollected: .+\n\n23:50-00:10 "樣品路113號前"\n00:11-00:13 after midnight "樣品路16號對面"\n/);
    expect(await route({ after: "00:10" })).toMatch(/2 stops, 1 of them from 00:10 on\.\n\n.+\n\n00:11-00:13 after midnight "樣品路16號對面"\n/);
    expect(await route({ day: "Wed" })).toContain("on Wed 23 Dec: no collection on that day.");
    clock.now += 9 * 60_000;
    expect(await route()).toContain("today, Wed 23 Dec: no collection on that day.");
    // On Saturday there's another round in the evening
    clock.now = Date.parse("2026-12-26T00:12:00+08:00");
    expect(await route()).toContain('still out, Fri 25 Dec: 2 stops. For the next one, ask with day "Sat".');
    clock.now += 2 * 60_000;
    expect(await route()).toContain("today, Sat 26 Dec: 2 stops.");
  });

  test("a long round that goes on after midnight can be read to its end", async () => {
    const { hosts, answers } = await setup();
    const at = (n: number) => `${22 + Math.floor(n / 60)}${String(n % 60).padStart(2, "0")}`;
    hosts.files["tainan-trash-collection-points"] = rows("tainan", Array.from({ length: 160 }, (_, n) => ({ district: "東區", place: `樣品路${n + 1}號`, at: at(n), seq: n + 1 })));
    const route = (more: { after?: string } = {}) => answers.route({ city: "tainan", route: "A", ...more });
    const cut = /with after "(.+)" for the 10 that follow/.exec(await route());
    const rest = await route({ after: cut![1]! });
    expect(rest).toMatch(/160 stops, 11 of them from 24:29 on\.\n\nCollected: garbage\.\n\n00:29 after midnight "樣品路150號"\n[^]+\n00:39 after midnight "樣品路160號"\n/);
    expect(rest).not.toContain("Cut off here");
  });

  test("what differs from the rest is said at the stop, and a time that can't be right is left out", async () => {
    const { answers } = await setup();
    expect(await answers.route({ city: "taichung", route: "900-XX", day: "Mon" })).toContain('Collected, where nothing else is said: garbage and recycling.\n\n15:25 "範例路一段143號"\n15:35 "範例路一段81號"\n19:05-19:10 "樣品路二段9號" (garbage)');
    expect(await answers.route({ city: "yilan", route: "範例區(周四)" })).toContain('2 stops.\n\nCollected: garbage and recycling.\n\n16:00 "範例五路口"\n16:15 "範例五路300號"\n\nLeft out, because their time in the data can\'t be right: "範例五路265巷143號".');
  });

  test("of the district that was said, when another one has a route of that name", async () => {
    const { hosts, answers } = await setup();
    const tainan = (second: number) => rows("tainan", [{ district: "南區", place: "南路1號" }, { district: "南區", place: "南路2號", seq: 2, at: "1710" }, { district: "北區", place: "北路1號", seq: second, at: "1705" }]);
    hosts.files["tainan-trash-collection-points"] = tainan(1);
    const text = await answers.route({ city: "tainan", route: "A", district: "南區" });
    expect(text).toMatch(/Route "A", 台南市 "南區", today, Thu 24 Dec: 2 stops\. The route of the same name in "北區" isn't here\.\n/);
    expect(text).not.toContain("北路1號");
    // One route that goes on into the next district stays whole
    const other = await setup();
    other.hosts.files["tainan-trash-collection-points"] = tainan(3);
    expect(await other.answers.route({ city: "tainan", route: "A", district: "南區" })).toMatch(/"南區", "北區", today, Thu 24 Dec: 3 stops\.\n[^]+"北路1號"/);
  });

  test("in Taipei the data can't tell if the next district has another route of that name, so that's said", async () => {
    const { hosts, answers } = await setup();
    const data = JSON.parse(hosts.files["trash-collection-points"]!) as { result: { results: Record<string, unknown>[] } };
    const [row] = data.result.results.filter((r) => r["行政區"] === "士林區");
    data.result.results.push({ ...row, _id: 9001, 行政區: "北投區", 地點: "臺北市北投區樣品路9號" });
    hosts.files["trash-collection-points"] = JSON.stringify(data);
    const route = `${String(row!["路線"])} ${String(row!["車次"])}`;
    expect(await answers.route({ city: "taipei", route, district: "士林區" })).toMatch(/ Its stops in "北投區" can be another route of the same name: the data doesn't say\.\n[^]+"樣品路9號"/);
    expect(await answers.route({ city: "taipei", route })).not.toContain("another route");
  });

  test("a district without its last character is the same one, and not another that only holds it", async () => {
    const { hosts, answers } = await setup();
    const stop = (district: string, place: string, seq: number) => ({ district, place, seq });
    hosts.files["tainan-trash-collection-points"] = rows("tainan", [stop("左鎮區", "樣品路1號", 1), stop("左鎮區", "樣品路2號", 2), stop("東區", "樣品路3號", 1)]);
    const whole = await answers.route({ city: "tainan", route: "A", district: "左鎮區" });
    expect(whole).toMatch(/: 2 stops\. The route of the same name in "東區" isn't here\./);
    expect(await answers.route({ city: "tainan", route: "A", district: "左鎮" })).toBe(whole);
    await expect(answers.route({ city: "tainan", route: "A", district: "左" })).rejects.toThrow('no route like "A" in "左"');
  });

  test("asks back when several have the name, or none", async () => {
    const { answers } = await setup();
    await expect(answers.route({ city: "new-taipei", route: "甲路線晚上" })).rejects.toThrow('2 routes are like "甲路線晚上". Which one? "220902 甲路線晚上", "242901 甲路線晚上"');
    expect(await answers.route({ city: "new-taipei", route: "甲路線晚上", district: "新莊區" })).toContain('Route "242901 甲路線晚上"');
    await expect(answers.route({ city: "new-taipei", route: "丙路線" })).rejects.toThrow("新北市 has no route like");
  });
});

describe("trucks right now", () => {
  test("only those that reported lately, with the stop they're at", async () => {
    const { hosts, clock, answers } = await setup();
    expect(await answers.trucks({ city: "new-taipei" })).toContain("No truck in 新北市 has reported a position in the last 10 minutes.");
    clock.now += 60_000;
    hosts.trucks[NEW_TAIPEI] = [
      truckIn("new-taipei", { at: clock.now - 60_000, lat: 25.019, lng: 121.464 }),
      truckIn("new-taipei", { at: clock.now - 11 * 60_000, car: "XXX-0002", lat: 25.019, lng: 121.464 }),
      truckIn("new-taipei", { at: clock.now, car: "XXX-0003", line: "999999", lat: 25.035, lng: 121.45, near: "新北市新莊區樣品街5號" }),
    ];
    const text = await answers.trucks({ city: "new-taipei" });
    expect(text).toContain('2 trucks in 新北市 reported a position in the last 10 minutes.\n\n- "XXX-0003" reported less than a minute ago near "新北市新莊區樣品街5號", on a route that isn\'t in the plan.\n- "XXX-0001" reported 1 min ago near "新北市板橋區範例路一段100號", route "220902 甲路線晚上", "板橋區". That\'s at or near its stop "範例路一段100號", where the plan has it at 18:40.');
    expect(await answers.trucks({ city: "new-taipei", district: "新莊區" })).toContain('1 truck in 新北市 reported a position in the last 10 minutes for "新莊區".');
    expect(await answers.trucks({ city: "new-taipei", route: "甲路線" })).toContain("1 truck");
  });
});

describe("trucks of one district", () => {
  test.each(["板橋區", "板橋"])("one on its round there is told while it's just over the border: %s", async (district) => {
    const { hosts, clock, answers } = await setup();
    hosts.trucks[NEW_TAIPEI] = [truckIn("new-taipei", { at: clock.now - 60_000, lat: 25.0191, lng: 121.464, near: "新北市土城區邊界路1號" })];
    expect(await answers.trucks({ city: "new-taipei", district })).toContain("1 truck in 新北市 reported a position in the last 10 minutes");
  });

  test("by the address it reported from, a truck is in the district that's written there, and in no other", async () => {
    const { hosts, clock, answers } = await setup();
    hosts.trucks[TAICHUNG] = [truckIn("taichung", { at: clock.now, car: "999-ZZ", lat: 24.18, lng: 120.69, near: "臺中市北屯區樣品路1號" })];
    for (const district of ["北屯區", "北屯", "台中市北屯區"]) expect(await answers.trucks({ city: "taichung", district }), district).toContain("1 truck in 台中市");
    for (const district of ["北", "北區", "屯區", "樣品"]) expect(await answers.trucks({ city: "taichung", district }), district).toContain("0 trucks in 台中市");
  });

  test.each(["中區", "東區"])("a truck whose round goes through several is told for each: %s", async (district) => {
    const { hosts, clock, answers } = await setup("2026-12-24T15:30");
    const file = hosts.files["taichung-trash-collection-points"]!;
    hosts.files["taichung-trash-collection-points"] = JSON.stringify((JSON.parse(file) as { location: string }[]).map((r) => (r.location.startsWith("樣品路") ? { ...r, area: "東區" } : r)));
    hosts.trucks[TAICHUNG] = [truckIn("taichung", { at: clock.now, car: "900-XX", line: "x", lat: 24.145, lng: 120.6763, near: "臺中市某處" })];
    expect(await answers.trucks({ city: "taichung", district })).toMatch(/1 truck in 台中市 [^]+, route "900-XX", "中區", "東區"\./);
    expect(await answers.trucks({ city: "taichung", district: "西區" })).toContain("0 trucks");
  });
});

describe("Taipei's sites and bins", () => {
  test("sites near a road, open or not, with the city's own note", async () => {
    const { answers } = await setup();
    const text = await answers.dropoff({ what: "sites", place: "士林區範例北路一段8號", limit: 2 });
    expect(text).toContain('Places where people in Taipei can bring their waste themselves, the nearest first. Distances are from the truck stop "範例北路1段8號前", "士林區".\n\n- "範例", "臺北市士林區範例北路1段211之3號", about 240 m away: open now until 22:00. Takes garbage, recycling and food scraps. The city\'s note: "周三、周日開放時間為06：00~16：00，其餘開放時間為06：00~22：00". Phone "(02)00000001"');
    expect(text).toContain("closed now, opens tomorrow 08:00. Takes garbage.");
    expect(text).toContain("2 more not shown.");
    expect(await answers.dropoff({ what: "sites", place: "中山區", openOnly: true })).toContain("None of Taipei's drop-off sites there is open now, as far as their hours are understood. 1 site there has hours that aren't understood. Ask again without open_only to see the city's note.");
    expect(await answers.dropoff({ what: "sites", place: "士林區範例北路一段8號", openOnly: true })).toMatch(/open now until 22:00[^]+\n\n1 site there has hours that aren't understood/);
    expect(await answers.dropoff({ what: "sites", place: "中山區" })).toContain("its hours aren't understood, see the note. Takes garbage, recycling and food scraps. The city's note: \"請洽現場人員\"");
  });

  test("a sentence about the hours that isn't understood is told as it is", async () => {
    const { hosts, answers } = await setup();
    const note = (text: string) => (hosts.files["taipei-dropoff"] = hosts.files["taipei-dropoff"]!.replace(/(周三、周日開放|每日)[^"]+/, text));
    note("每日06：00~21：00，周三公休");
    expect(await answers.dropoff({ what: "sites", place: "士林區" })).toContain('its hours aren\'t understood, see the note. Takes garbage, recycling and food scraps. The city\'s note: "每日06：00~21：00，周三公休"');
  });

  test("bins near a position", async () => {
    const { answers } = await setup();
    expect(await answers.dropoff({ what: "bins", latitude: 25.095, longitude: 121.525 })).toContain('- "範例北路1段180號對面", "士林區", about 20 m away\n- "範例捷運站", "士林區", about 250 m away ("7處")');
  });

  test("only in Taipei", async () => {
    const { answers } = await setup();
    await expect(answers.dropoff({ what: "sites", place: "新北市板橋區範例路" })).rejects.toThrow("isn't in Taipei");
    await expect(answers.dropoff({ what: "sites" })).rejects.toThrow("Give a place in Taipei");
    await expect(answers.dropoff({ what: "sites", place: "無此路" })).rejects.toThrow("wasn't found in Taipei");
    await expect(answers.dropoff({ what: "sites", place: "台北市" })).rejects.toThrow("Give a road or a district in Taipei");
  });

  test("distances from another address than the one asked for say so", async () => {
    const { answers } = await setup();
    expect(await answers.dropoff({ what: "sites", place: "士林區範例北路一段12號" })).toContain('Distances are from the truck stop "範例北路1段8號前", "士林區". Nothing in the data is written like "士林區範例北路一段12號", so check that it\'s the right place.\n\n');
  });

  test("distances from a road with a similar name say so, when the one asked for has no position", async () => {
    const { hosts, answers } = await setup();
    const data = JSON.parse(hosts.files["trash-collection-points"]!) as { result: { results: Record<string, unknown>[] } };
    const [row] = data.result.results.filter((r) => r["行政區"] === "士林區");
    data.result.results.push({ ...row, _id: 9001, 地點: "臺北市士林區民生路7號", 經度: "", 緯度: "" }, { ...row, _id: 9002, 地點: "臺北市士林區新民生路5號" });
    hosts.files["trash-collection-points"] = JSON.stringify(data);
    expect(await answers.dropoff({ what: "sites", place: "士林區民生路" })).toContain('Distances are from the truck stop "新民生路5號", "士林區", maybe another place with a similar name.\n\n');
  });
});
