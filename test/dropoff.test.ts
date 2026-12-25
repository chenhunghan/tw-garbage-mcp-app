/** Taipei's opening hours, which are sentences, and what the two files give. */
import { describe, expect, test } from "vitest";
import { BINS, openingHours, openNow, type Site, SITES } from "../src/dropoff.ts";
import { Unreadable } from "../src/stops/read.ts";
import { inTaiwan } from "../src/when.ts";
import { FILES } from "./emulator/samples.ts";

const WEEK = 127;
const h = (from: number, to: number) => [from * 60, to * 60];

describe("opening hours", () => {
  test.each([
    ["開放時間06：00~11：00、14：00~21：00", [{ days: WEEK, hours: [h(6, 11), h(14, 21)] }]],
    ["周三、周日開放時間為06：00~16：00，其餘開放時間為06：00~22：00", [{ days: 68, hours: [h(6, 16)] }, { days: 59, hours: [h(6, 22)] }]],
    ["收受時間為每周一、二、四、五、六上午07：00~08：00", [{ days: 59, hours: [h(7, 8)] }]],
    ["開放時間08：00~09：00(每周三、日、颱風天、停班日暫停開放)", [{ days: 59, hours: [h(8, 9)] }]],
    ["週一至週五 8:00-17:00", [{ days: 31, hours: [h(8, 17)] }]],
    ["開放時間07：00~10：00、14：00 ~17：00、20：00 ~ 24：00", [{ days: WEEK, hours: [h(7, 10), h(14, 17), h(20, 24)] }]],
    ["開放時間：06：00～11：00 其他：開放時間 06：00～11：00，僅收受一般垃圾", [{ days: WEEK, hours: [h(6, 11)] }]],
    ["週六至週一08：00~12：00", [{ days: 97, hours: [h(8, 12)] }]],
    ["每週日、一 08：00~12：00", [{ days: 65, hours: [h(8, 12)] }]],
    ["開放時間06：00~21：00(每周三、周日暫停開放)", [{ days: 59, hours: [h(6, 21)] }]],
    ["開放時間06：00~21：00(每周三至周五暫停開放)", [{ days: 99, hours: [h(6, 21)] }]],
    ["開放時間06：00~21：00(颱風天、停班日暫停開放)，國定假日不開放", [{ days: WEEK, hours: [h(6, 21)] }]],
    ["停車場旁，周六08：00~12：00", [{ days: 32, hours: [h(8, 12)] }]],
    ["請洽現場人員", undefined],
    ["", undefined],
    // Days or times that aren't read are never left out: it would be told as open or closed on the wrong day
    ["周一至周六，06：00~21：00", undefined],
    ["每周一、二、四、五、六開放，時間為07：00~08：00", undefined],
    ["每日06：00~21：00，周三公休", undefined],
    ["每日06：00~21：00(周三公休)", undefined],
    ["除周三外06：00~22：00", undefined],
    ["周三不開放，其餘開放時間為06：00~22：00", undefined],
    ["平日08：00~17：00", undefined],
    ["每日08：00~17：00，例假日休息", undefined],
    ["周一至周五、周日06：00~21：00", undefined],
    ["周一至五、日06：00~21：00", undefined],
    ["周一、三及周五06：00~21：00", undefined],
    ["周一二四07：00~08：00", undefined],
    ["周一至周五08：00~12：00，14：00~17：00", undefined],
    ["開放時間06：00~22：00，周三、周日06：00~16：00", undefined],
    ["18：00~22：00、23：00~02：00", undefined],
    ["上午8時至12時，周六08：00~10：00", undefined],
    ["周三06：00至16：00，其餘開放時間為06：00~22：00", undefined],
    ["22:00~06:00", undefined],
  ])("%s", (note, rules) => expect(openingHours(note)).toEqual(rules));
});

describe("the files", () => {
  const sites = SITES.read(FILES["taipei-dropoff"]!);
  const named = (name: string): Site => sites.find((s) => s.name === name)!;
  const state = (name: string, moment: string) => openNow(named(name), inTaiwan(Date.parse(`${moment}:00+08:00`)))?.text;

  test("what each site takes, and whether it's open", () => {
    expect(sites.map((s) => s.accepts.length)).toEqual([3, 1, 3, 1]);
    expect(named("樣品").accepts).toEqual(["garbage"]);
    expect(state("範例", "2026-12-23T15:59")).toBe("open now until 16:00");
    expect(state("範例", "2026-12-23T16:00")).toBe("closed now, opens tomorrow 06:00");
    expect(state("樣品", "2026-12-26T09:00")).toBe("closed now, opens Mon 08:00");
    expect(state("廚餘", "2026-12-24T19:00")).toBe("closed now, opens Sun 18:00");
    expect(state("看板", "2026-12-24T19:00")).toBeUndefined();
  });

  test("bins, and files that aren't what we know", () => {
    expect(BINS.read(FILES["taipei-street-bins"]!).map((b) => b.venue)).toEqual([false, true]);
    for (const kind of [SITES, BINS]) for (const bad of ["{}", "[]", '[{"x":1}]', "<html>"]) expect(() => kind.read(bad)).toThrow(Unreadable);
  });
});

test("weekends and working days by another name aren't taken for every day", () => {
  for (const note of ["週末08:00~12:00", "08:00~17:00，周末休息", "08:00~17:00，六、日休息", "08:00~17:00(六日不開放)", "工作日08:00~17:00", "上班日08:00~17:00", "08:00~17:00，周休二日", "週1至週5 08:00~17:00", "星期１、３、５ 08:00~17:00", "08:00~17:00，週7休息", "08:00~17:00(一至五)"]) expect(openingHours(note), note).toBeUndefined();
  expect(openingHours("08:00~17:00，國定假日休息")).toEqual([{ days: 127, hours: [[480, 1020]] }]);
  expect(openingHours("週六、日08:00~12:00")).toEqual([{ days: 96, hours: [[480, 720]] }]);
});
