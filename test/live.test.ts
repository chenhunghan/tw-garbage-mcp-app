/** Live positions: reading the two cities' feeds, and leaving a service alone that doesn't answer. */
import { describe, expect, test } from "vitest";
import { send } from "../src/data/send.ts";
import { FRESH_MS, keyOf, Live, momentOf, stopAt, trucksIn } from "../src/live.ts";
import { CITIES } from "../src/cities.ts";
import { readStops } from "../src/stops/read.ts";
import { NEW_TAIPEI, TAICHUNG } from "./emulator/hosts.ts";
import { FILES, truckIn } from "./emulator/samples.ts";
import { fakeHosts, memory } from "./support/setup.ts";

const NOW = Date.parse("2026-12-24T18:45:00+08:00");

describe("a feed", () => {
  test("times of both cities are Taiwan's", () => {
    expect(["2026/12/24 18:45:00", "20261224T184500", "2026-12-24 18:45", ""].map(momentOf)).toEqual([NOW, NOW, undefined, undefined]);
  });

  test("gives each truck's newest position, and leaves out what can't be one", () => {
    const here = { lat: 25.02, lng: 121.466 };
    const rows = [truckIn("new-taipei", { at: NOW - 60_000, ...here }), truckIn("new-taipei", { at: NOW, ...here, lat: 25.021 }), truckIn("new-taipei", { at: NOW, car: "XXX-0002", lat: 0, lng: 0 }), { car: "XXX-0003" }, null];
    expect(trucksIn("new-taipei", JSON.stringify(rows))).toEqual([{ plate: "XXX-0001", key: "220902", at: NOW, lat: 25.021, lng: 121.466, near: "新北市板橋區範例路一段100號" }]);
    expect(() => trucksIn("new-taipei", '{"message":"no"}')).toThrow();
  });

  test.each(["new-taipei", "taichung"] as const)("rows of another shape aren't read as no trucks: %s", (city) => {
    const row = truckIn(city, { at: NOW, lat: 25.02, lng: 121.466 }) as object as Record<string, string>;
    const read = (...rows: object[]) => trucksIn(city, JSON.stringify(rows));
    for (const name of ["car", "time", ...(city === "taichung" ? ["X", "Y"] : ["lineid", "longitude", "latitude"])]) {
      const { [name]: value, ...rest } = row;
      expect(() => read({ ...rest, renamed: value }), name).toThrow("No row");
      // One such row among others is only left out
      expect(read({ ...rest, renamed: value }, row), name).toHaveLength(1);
    }
    expect(() => read({ ...row, time: "2026-12-24 18:45" })).toThrow("No row");
    // No trucks, or none with a signal or on a route, is an answer
    expect(read()).toEqual([]);
    expect(read(truckIn(city, { at: NOW, lat: 0, lng: 0 }))).toEqual([]);
    if (city === "new-taipei") expect(read({ ...row, lineid: "" })).toEqual([]);
  });

  test("a truck is joined to its route by number in New Taipei, by plate in Taichung", () => {
    const [truck] = trucksIn("taichung", JSON.stringify([truckIn("taichung", { at: NOW, car: "900XX", lat: 24.145, lng: 120.6763 })]));
    expect(truck!.key).toBe(keyOf("taichung", "900-XX"));
    expect(keyOf("new-taipei", "220902 甲路線晚上")).toBe("220902");
  });

  test("where one spot is passed twice, the plan's time decides which stop it is", () => {
    const round = readStops("new-taipei", FILES[CITIES["new-taipei"].file]!).filter((s) => s.place.includes("188巷口"));
    const truck = { plate: "", key: "", at: NOW, lat: 25.0201, lng: 121.466, near: "" };
    expect(stopAt(truck, round, 18 * 60 + 45)?.stop.at).toBe(18 * 60 + 47);
    expect(stopAt(truck, round, 14 * 60)?.stop.at).toBe(13 * 60 + 47);
    expect(stopAt({ ...truck, lat: 25.03 }, round, 14 * 60)).toBeUndefined();
  });
});

describe("the service", () => {
  async function setup() {
    const hosts = await fakeHosts();
    const clock = { now: NOW };
    const { kept } = memory(() => clock.now);
    return { hosts, clock, kept, live: new Live(kept, send) };
  }

  test("is asked for everything at once, and not again for a while", async () => {
    const { hosts, clock, live } = await setup();
    hosts.trucks[NEW_TAIPEI] = [truckIn("new-taipei", { at: NOW, lat: 25.02, lng: 121.466 })];
    const all = await Promise.all([live.trucks("new-taipei"), live.trucks("new-taipei")]);
    expect(all.map((t) => t.length)).toEqual([1, 1]);
    clock.now += FRESH_MS - 1;
    await live.trucks("new-taipei");
    expect(hosts.heard).toHaveLength(1);
    clock.now += 1;
    await live.trucks("new-taipei");
    expect(hosts.heard).toHaveLength(2);
    // Its firewall refuses requests with an Origin
    expect(hosts.heard[0]!.headers).not.toHaveProperty("origin");
  });

  test.each([
    ["doesn't answer", "hang up", "didn't answer", 15],
    ["answers with a page", { body: "<html>Request Rejected</html>" }, "answered with something else", 15],
    ["answers in another shape", { body: '[{"plate":"900-XX","lat":"24.1","lng":"120.6"}]' }, "answered with something else", 15],
    ["fails", { status: 502 }, "answered with something else", 15],
    ["says no", { status: 403 }, "turned this program's request away", 60],
    ["says it's too much", { status: 429, headers: { "Retry-After": "3600" } }, "turned this program's request away", 60],
  ] as const)("is left alone when it %s", async (_, answer, said, minutes) => {
    const { hosts, clock, kept, live } = await setup();
    hosts.instead = () => answer;
    await expect(live.trucks("taichung")).rejects.toThrow(said);
    // Another process, too
    for (const one of [live, new Live(kept, send)]) await expect(one.trucks("taichung")).rejects.toThrow("only inside Taiwan");
    expect(hosts.asked).toEqual([TAICHUNG]);
    // The other city's service has nothing to do with it
    hosts.instead = () => undefined;
    expect(await live.trucks("new-taipei")).toEqual([]);
    clock.now += minutes * 60_000 + 1;
    expect(await live.trucks("taichung")).toEqual([]);
  });
});
