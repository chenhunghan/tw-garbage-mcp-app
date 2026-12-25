import { existsSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { describe, expect, test } from "vitest";
import { openKept } from "../src/local/files.ts";
import { call, computer } from "./support/computer.ts";
import { onDisk, until } from "./support/setup.ts";

const ended = (child: { once(event: "exit", fn: (code: number | null) => void): unknown }) => new Promise<number | null>((done) => child.once("exit", done));
const PLACE = "基隆市中山區範例路1號";

describe("the command", () => {
  test("answers an assistant, and the file is there the next time, in a folder that only this person can read", async () => {
    const pc = await computer();
    const first = await pc.assistant();
    expect(await call(first, "when", { place: PLACE })).toContain("17:35-17:36");
    await first.close();
    expect(await call(await pc.assistant(), "when", { place: PLACE })).toContain("17:35-17:36");
    expect(pc.hosts.asked).toEqual(["data-meta", "keelung"]);
    if (process.platform !== "win32") {
      expect(statSync(pc.folder).mode & 0o777).toBe(0o700);
      for (const file of readdirSync(pc.folder)) expect(statSync(join(pc.folder, file)).mode & 0o077, file).toBe(0);
    }
  });

  test("two assistants at once: each file is fetched once", async () => {
    const pc = await computer();
    const [one, two] = await Promise.all([pc.assistant(), pc.assistant()]);
    const all = await Promise.all([call(one, "when", { place: PLACE }), call(two, "when", { place: PLACE }), call(one, "when", { place: "宜蘭縣三星鄉範例五路口" }), call(two, "when", { place: "宜蘭縣三星鄉範例五路口" })]);
    for (const text of all) expect(text).toContain("Data: ");
    expect(pc.hosts.asked.sort()).toEqual(["data-meta", "keelung", "yilan"]);
  });

  test("ends with its assistant, also while the host hasn't answered", async () => {
    const pc = await computer();
    let answer = (): void => undefined;
    pc.hosts.instead = () => new Promise((done) => (answer = () => done(undefined)));
    const child = pc.start();
    const end = ended(child);
    const say = (message: object) => child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
    say({ id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } } });
    say({ method: "notifications/initialized" });
    say({ id: 2, method: "tools/call", params: { name: "garbage_when", arguments: { place: PLACE } } });
    await until("the host to be asked", () => pc.hosts.heard.length === 1);
    child.stdin.end();
    expect(await end).toBe(0);
    answer();
  });

  test("what was asked leaves nothing on the disk", async () => {
    const pc = await computer();
    const client = await pc.assistant();
    await call(client, "when", { place: "基隆市中山區我家旁邊" });
    await call(client, "when", { latitude: 25.13012, longitude: 121.74012 });
    const saved = onDisk(pc.folder);
    expect(saved).toContain("keelung");
    for (const asked of ["我家旁邊", "25.1301", "121.7401"]) expect(saved).not.toContain(Buffer.from(asked).toString("latin1"));
  });

  test("reset deletes everything, also a damaged file", async () => {
    const pc = await computer();
    await call(await pc.assistant(), "when", { place: PLACE });
    expect(onDisk(pc.folder)).toContain("keelung");
    expect(await pc.run(["reset"])).toMatchObject({ code: 0, stdout: expect.stringContaining("Everything it kept is deleted") });
    expect(onDisk(pc.folder)).not.toContain("keelung");
    const { database, close } = openKept(join(pc.folder, "data.sqlite"));
    expect(["files", "kept"].flatMap((table) => database.all(`SELECT * FROM ${table}`))).toEqual([]);
    close();
    writeFileSync(join(pc.folder, "data.sqlite"), "x".repeat(8192));
    expect(await pc.run([])).toMatchObject({ code: 1, stderr: expect.stringContaining("is damaged. Delete it with the command reset") });
    expect(await pc.run(["reset"])).toMatchObject({ code: 0 });
    expect(existsSync(join(pc.folder, "data.sqlite"))).toBe(false);
  });

  test("after a reset, an assistant that's open goes on: it fetches again", async () => {
    const pc = await computer();
    const open = await pc.assistant();
    await call(open, "when", { place: PLACE });
    expect(await pc.run(["reset"])).toMatchObject({ code: 0 });
    expect(await call(open, "when", { place: "宜蘭縣三星鄉範例五路口" })).toContain('"範例五路口", 宜蘭縣');
    expect(await call(open, "when", { place: PLACE })).toContain("17:35-17:36");
    // And it shares what it has with the next one
    expect(await call(await pc.assistant(), "when", { place: PLACE })).toContain("17:35-17:36");
    expect(pc.hosts.asked).toEqual(["data-meta", "keelung", "data-meta", "yilan", "keelung"]);
  });

  test("reset waits for an assistant that's fetching, so nothing is written after it", async () => {
    const pc = await computer();
    const client = await pc.assistant();
    let answer = (): void => undefined;
    pc.hosts.instead = ({ path }) => (path.includes("keelung") ? new Promise((done) => (answer = () => done(undefined))) : undefined);
    const asked = call(client, "when", { place: PLACE });
    await until("the file to be asked for", () => pc.hosts.asked.includes("keelung"));
    const reset = pc.run(["reset"]);
    // Long enough for a reset that doesn't wait
    await Promise.race([reset, delay(1500)]);
    answer();
    expect(await asked).toContain("17:35-17:36");
    expect(await reset).toMatchObject({ code: 0 });
    expect(onDisk(pc.folder)).not.toContain("keelung");
  });

  test("an unknown word explains what there is, and touches nothing", async () => {
    const pc = await computer();
    expect(await pc.run(["setup"])).toMatchObject({ code: 1, stdout: expect.stringContaining("reset     delete the stops that were fetched") });
    expect(await pc.run(["--help"])).toMatchObject({ code: 0 });
    expect(existsSync(pc.folder)).toBe(false);
  });
});
