/** Which files are fetched and when, with a clock of the test's own. */
import { describe, expect, test } from "vitest";
import { Files, type Kind, MOST_BYTES, MOST_FILES } from "../src/data/files.ts";
import { read, send, USER_AGENT } from "../src/data/send.ts";
import type { FakeHosts, Heard } from "./emulator/hosts.ts";
import { fakeHosts, memory } from "./support/setup.ts";

const HOUR = 3_600_000;
const kind = (name: string, dates = name): Kind<unknown[]> => ({
  name: `${name}-trash-collection-points`,
  dates,
  read: (json) => {
    const rows = JSON.parse(json) as unknown;
    if (!Array.isArray(rows)) throw new Error("no rows");
    return rows;
  },
});

async function setup() {
  const hosts = await fakeHosts();
  const clock = { now: Date.parse("2026-12-24T02:00:00Z") };
  const { kept, database } = memory(() => clock.now);
  const make = () => {
    let last: Promise<unknown> = Promise.resolve();
    return new Files(kept, database, send, (run) => {
      const next = last.then(run);
      last = next.catch(() => undefined);
      return next;
    });
  };
  return { hosts, clock, database, make, files: make() };
}
/** What was asked for since the last time */
const asked = (hosts: FakeHosts) => {
  const all = hosts.asked;
  hosts.heard.length = 0;
  return all;
};

describe("a city's file", () => {
  test("is fetched when it's asked about, once, also by several at once", async () => {
    const { hosts, files } = await setup();
    const all = await Promise.all([files.get(kind("keelung")), files.get(kind("keelung")), files.get(kind("yilan"))]);
    expect(all.map((f) => f.value.length)).toEqual([2, 2, 3]);
    expect(all[0]).toMatchObject({ checked: Date.parse("2026-12-21T02:09:14.199Z"), changed: Date.parse("2026-12-14T02:09:14.199Z") });
    expect(all[0]!.old).toBeUndefined();
    expect(asked(hosts)).toEqual(["data-meta", "keelung", "yilan"]);
  });

  test("goes out with this program's name, and nothing about what was asked", async () => {
    const { hosts, files } = await setup();
    await files.get(kind("keelung"));
    for (const h of hosts.heard) {
      expect(h.headers["user-agent"]).toBe(USER_AGENT);
      for (const name of ["cookie", "referer", "origin"]) expect(h.headers).not.toHaveProperty(name);
      expect(h.path).not.toContain("?");
    }
    expect(USER_AGENT).toMatch(/^tw-garbage-mcp-app\/[\d.]+ \(\+https:\/\/github\.com\/chenhunghan\/tw-garbage-mcp-app\)$/);
  });

  test("is kept, and only the list of dates is asked for, once a day", async () => {
    const { hosts, clock, make, files } = await setup();
    await files.get(kind("keelung"));
    asked(hosts);
    clock.now += 23 * HOUR;
    // Another process, with nothing in memory
    expect((await make().get(kind("keelung"))).value).toHaveLength(2);
    expect(asked(hosts)).toEqual([]);
    clock.now += 2 * HOUR;
    (hosts.dates["keelung"] as { checkedAt: string }).checkedAt = "2026-12-25T02:00:00Z";
    expect(await files.get(kind("keelung"))).toMatchObject({ checked: Date.parse("2026-12-25T02:00:00Z") });
    await files.get(kind("keelung"));
    expect(asked(hosts)).toEqual(["data-meta"]);
  });

  test("is fetched again when it has changed", async () => {
    const { hosts, clock, files } = await setup();
    await files.get(kind("keelung"));
    asked(hosts);
    clock.now += 25 * HOUR;
    hosts.files["keelung-trash-collection-points"] = '[{"a":1}]';
    hosts.modified = "Fri, 25 Dec 2026 02:00:00 GMT";
    hosts.dates["keelung"] = { updatedAt: "2026-12-25T01:59:00Z", checkedAt: "2026-12-25T01:59:00Z" };
    expect((await files.get(kind("keelung"))).value).toEqual([{ a: 1 }]);
    expect(asked(hosts)).toEqual(["data-meta", "keelung"]);
  });

  test("has its own date when the list says only when it changed", async () => {
    const { hosts, clock, files } = await setup();
    hosts.dates["keelung"] = { updatedAt: "2026-12-14T02:09:14Z" };
    for (let i = 0; i < 2; i++) {
      expect(await files.get(kind("keelung"))).toMatchObject({ checked: Date.parse(hosts.modified), changed: Date.parse("2026-12-14T02:09:14Z") });
      clock.now += 25 * HOUR;
    }
  });

  test("that is still the one from before isn't taken for the new one", async () => {
    const { hosts, clock, files } = await setup();
    // A cache on the way: the dates are new already, the file isn't
    hosts.dates["keelung"] = { updatedAt: "2026-12-24T01:59:00Z", checkedAt: "2026-12-24T01:59:00Z" };
    // Nor is it said to have been compared today
    expect((await files.get(kind("keelung"))).checked).toBe(Date.parse(hosts.modified));
    await files.get(kind("keelung"));
    expect(asked(hosts)).toEqual(["data-meta", "keelung"]);
    clock.now += 25 * HOUR;
    hosts.modified = "Thu, 24 Dec 2026 02:05:00 GMT";
    expect((await files.get(kind("keelung"))).changed).toBe(Date.parse("2026-12-24T01:59:00Z"));
    expect(asked(hosts)).toEqual(["data-meta", "keelung"]);
  });

  test.each([
    ["empty", () => undefined],
    ["gone", (h: Heard) => (h.path === "/data-meta.json" ? { status: 404, body: "<!doctype html>" } : undefined)],
  ])("without dates is good for a day: the list is %s", async (_, instead) => {
    const { hosts, clock, files } = await setup();
    hosts.dates = {};
    hosts.instead = instead;
    expect(await files.get(kind("keelung"))).toEqual({ value: expect.any(Array), checked: Date.parse(hosts.modified) });
    await files.get(kind("keelung"));
    clock.now += 25 * HOUR;
    await files.get(kind("keelung"));
    expect(asked(hosts)).toEqual(["data-meta", "keelung", "data-meta", "keelung"]);
  });
});

describe("a host in trouble", () => {
  test("is left alone for an hour while there's a copy, which says why it's old", async () => {
    const { hosts, clock, files } = await setup();
    await files.get(kind("keelung"));
    asked(hosts);
    clock.now += 49 * HOUR;
    hosts.instead = () => "hang up";
    for (let i = 0; i < 3; i++) {
      const old = await files.get(kind("keelung"));
      expect(old.value).toHaveLength(2);
      expect(old).toMatchObject({ checked: Date.parse("2026-12-21T02:09:14.199Z"), old: "The stops come from garbage.yukai.dev. It didn't answer. It's asked again in an hour." });
    }
    expect(asked(hosts)).toEqual(["data-meta"]);
    clock.now += HOUR + 1;
    hosts.instead = () => undefined;
    expect((await files.get(kind("keelung"))).old).toBeUndefined();
    expect(asked(hosts)).toEqual(["data-meta"]);
  });

  test("without a copy, it's asked again after a minute", async () => {
    const { hosts, clock, files } = await setup();
    hosts.instead = () => ({ status: 503 });
    await expect(files.get(kind("keelung"))).rejects.toThrow("It answered without the data (status 503). Try again in a few minutes.");
    await expect(files.get(kind("keelung"))).rejects.toThrow("status 503");
    expect(asked(hosts)).toEqual(["data-meta"]);
    hosts.instead = () => undefined;
    clock.now += 61_000;
    expect((await files.get(kind("keelung"))).value).toHaveLength(2);
    // And what another city's file needs isn't held back any more
    clock.now += 1000;
    expect((await files.get(kind("yilan"))).value).toHaveLength(3);
  });

  test("a city without a copy is asked for after a minute, also when another city has one", async () => {
    const { hosts, clock, files } = await setup();
    await files.get(kind("keelung"));
    clock.now += 25 * HOUR;
    hosts.instead = () => ({ status: 503 });
    await expect(files.get(kind("yilan"))).rejects.toThrow("(status 503). Try again in a few minutes.");
    // The one with a copy waits longer, and each is told its own time
    expect((await files.get(kind("keelung"))).old).toContain("(status 503). It's asked again in an hour.");
    hosts.instead = () => undefined;
    asked(hosts);
    clock.now += 61_000;
    expect((await files.get(kind("keelung"))).old).toContain("asked again in an hour");
    expect(asked(hosts)).toEqual([]);
    expect((await files.get(kind("yilan"))).value).toHaveLength(3);
  });

  test.each([
    ["is gone", undefined, "It doesn't have this file any more (status 404)."],
    ["can't be read", '{"something":"else"}', "The file has changed in a way this program doesn't understand."],
  ])("one file that %s is only that city's trouble", async (_, body, why) => {
    const { hosts, clock, files } = await setup();
    const name = "yilan-trash-collection-points";
    const { [name]: good, ...others } = hosts.files;
    hosts.files = { ...others, ...(body !== undefined && { [name]: body }) };
    await expect(files.get(kind("yilan"))).rejects.toThrow(`${why} Try again in a few minutes.`);
    expect((await files.get(kind("keelung"))).old).toBeUndefined();
    // It's left alone for a minute, too
    await expect(files.get(kind("yilan"))).rejects.toThrow(why);
    expect(asked(hosts)).toEqual(["data-meta", "yilan", "keelung"]);
    hosts.files[name] = good!;
    clock.now += 61_000;
    expect((await files.get(kind("yilan"))).value).toHaveLength(3);
    // With a copy, for an hour
    clock.now += 25 * HOUR;
    hosts.files = others;
    hosts.dates["yilan"] = { updatedAt: "2026-12-25T01:59:00Z", checkedAt: "2026-12-25T01:59:00Z" };
    asked(hosts);
    for (let i = 0; i < 2; i++) expect((await files.get(kind("yilan"))).old).toBe("The stops come from garbage.yukai.dev. It doesn't have this file any more (status 404). It's asked again in an hour.");
    expect(asked(hosts)).toEqual(["data-meta", "yilan"]);
  });

  test.each([
    [403, {}, 60],
    [429, {}, 15],
    [429, { "Retry-After": "7200" }, 120],
    [429, { "Retry-After": "Thu, 24 Dec 2026 05:00:00 GMT" }, 180],
    [429, { "Retry-After": "9999999" }, 1440],
  ])("after a %i with %o it's left alone for %i minutes", async (status, headers, minutes) => {
    const { hosts, clock, files } = await setup();
    hosts.instead = () => ({ status, headers: headers as Record<string, string> });
    await expect(files.get(kind("keelung"))).rejects.toThrow("turned this program's requests away, so it's left alone until");
    hosts.instead = () => undefined;
    clock.now += minutes * 60_000 - 1000;
    await expect(files.get(kind("keelung"))).rejects.toThrow("turned this program's requests away");
    expect(asked(hosts)).toHaveLength(1);
    clock.now += 2000;
    expect((await files.get(kind("keelung"))).value).toHaveLength(2);
  });

  test.each([
    ["breaks off", (page: ReadableStreamDefaultController) => page.error(new Error("reset"))],
    ["never ends", () => undefined],
    ["is too long", (page: ReadableStreamDefaultController) => (page.enqueue(new Uint8Array(200)), page.close())],
  ])("a no is one as soon as it begins, also when its page %s", async (_, then) => {
    for (const status of [403, 429]) {
      const body = new ReadableStream({ start: (page) => (page.enqueue(new Uint8Array(10)), then(page)) });
      const limits = { ms: 300, bytes: 100, again: () => false };
      expect(await read(limits, async () => new Response(body, { status, headers: { "Retry-After": "7200" } }))).toEqual({ status, headers: { "retry-after": "7200" }, body: "" });
    }
  });

  test("a changed or broken file never takes the place of a good one", async () => {
    const { hosts, clock, files } = await setup();
    await files.get(kind("keelung"));
    clock.now += 25 * HOUR;
    hosts.dates["keelung"] = { updatedAt: "2026-12-20T01:59:00Z", checkedAt: "2026-12-20T01:59:00Z" };
    hosts.files["keelung-trash-collection-points"] = '{"something":"else"}';
    const file = await files.get(kind("keelung"));
    expect([file.value.length, file.old]).toEqual([2, expect.stringContaining("The file has changed in a way this program doesn't understand.")]);
  });

  test("an answer that leads elsewhere isn't followed, a page isn't data, and an endless one isn't read to its end", async () => {
    const { hosts, clock, files } = await setup();
    for (const instead of [{ status: 302, headers: { Location: "https://elsewhere.example/" } }, { body: "<!doctype html>" }]) {
      hosts.instead = () => instead;
      await expect(files.get(kind("keelung"))).rejects.toThrow("It answered without the data");
      clock.now += 61_000;
    }
    hosts.instead = (h) => (h.path.includes("meta") ? undefined : { body: `["${"x".repeat(MOST_BYTES)}"]` });
    await expect(files.get(kind("keelung"))).rejects.toThrow("It didn't answer");
    expect(hosts.heard.map((h) => h.host)).not.toContain("elsewhere.example");
  });

  test("no more than a day's worth is ever asked for", async () => {
    const { hosts, clock, files } = await setup();
    hosts.instead = () => ({ status: 500 });
    for (let i = 0; i < MOST_FILES + 5; i++) {
      await files.get(kind("keelung")).catch(() => undefined);
      clock.now += 61_000;
    }
    expect(hosts.heard).toHaveLength(MOST_FILES);
    await expect(files.get(kind("keelung"))).rejects.toThrow(`fetches ${MOST_FILES} files a day at most`);
  });
});
