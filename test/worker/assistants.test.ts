/** What assistants meet: OAuth, the tools, and the same answers as from a person's own computer. */
import { describe, expect, test } from "vitest";
import type { FakeHosts } from "../emulator/hosts.ts";
import { NEW_TAIPEI, PUBLISHED, TAICHUNG } from "../emulator/hosts.ts";
import { truckIn } from "../emulator/samples.ts";
import { call, computer } from "../support/computer.ts";
import { field, PIN, server } from "../support/server.ts";
import { onDisk, until } from "../support/setup.ts";

const mcp = (origin: string, headers: Record<string, string> = {}) =>
  fetch(`${origin}/mcp`, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...headers }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }) });

describe("connecting", () => {
  test("nobody gets in without a token, and everyone hears where to get one", async () => {
    const at = await server();
    const res = await mcp(at.origin, { "X-Connected": "made-up" });
    expect(res.status).toBe(401);
    expect(res.headers.get("WWW-Authenticate")).toContain("resource_metadata");
    const metadata = (await (await fetch(`${at.origin}/.well-known/oauth-authorization-server`)).json()) as { registration_endpoint: string };
    expect(metadata.registration_endpoint).toBe(`${at.origin}/register`);
    expect((await at.get("/nothing")).status).toBe(404);
    expect(await (await at.get("/muse.md")).text()).toContain(`${at.origin}/mcp`);
  });

  test("another browser can't allow what this one was asked, and a second press connects nothing more", async () => {
    const at = await server();
    const app = await at.asking();
    const id = field(await (await at.get(app.page)).text(), "id");
    const cookies = new Map(at.cookies);
    at.cookies.clear();
    expect((await at.send("/authorize", { id, pin: PIN })).status).toBe(400);
    const answers = await Promise.all([1, 2].map(async () => (await at.get("/authorize", { method: "POST", body: new URLSearchParams({ id, pin: PIN }), headers: { Cookie: [...cookies].map((c) => c.join("=")).join("; ") } })).status));
    expect(answers.sort()).toEqual([200, 409]);
    await at.open();
    expect([...(await (await at.get("/settings?show=assistants")).text()).matchAll(/class="pick"/g)]).toHaveLength(1);
  });

  test("a disconnected assistant is out at once, also with tokens it still has", async () => {
    const at = await server();
    const app = await at.connect();
    expect((await mcp(at.origin, { Authorization: `Bearer ${app.access_token}` })).status).toBe(200);
    await at.open();
    const id = /app=([^"]+)"/.exec(await (await at.get("/settings?show=assistants")).text())![1]!;
    await at.send("/settings", { action: "disconnect", app: id });
    expect((await mcp(at.origin, { Authorization: `Bearer ${app.access_token}` })).status).toBe(401);
    expect((await app.renew(app.refresh_token)).ok).toBe(false);
  });

  test("a renewal that brings a disconnected assistant back in the OAuth library's storage doesn't let it in", async () => {
    const at = await server();
    const [gone, other] = [await at.connect(), await at.connect()];
    // Only what the object remembers, as if the library's own deletion had been overwritten
    const namespace = await at.mf.getDurableObjectNamespace("GARBAGE");
    const object = namespace.get(namespace.idFromName("owner")) as unknown as { disconnect(grant: string): Promise<void> };
    await object.disconnect(gone.access_token.split(":")[1]!);
    const status = async (app: typeof gone) => [(await mcp(at.origin, { Authorization: `Bearer ${app.access_token}`, "X-Connected": "another" })).status, (await app.renew(app.refresh_token)).status];
    expect([await status(gone), await status(other)]).toEqual([[401, 400], [200, 200]]);
  });

  test("behind the sign-in, the object gets every Mcp- header, but no token and no cookie", async () => {
    const at = await server({ tells: true });
    const { access_token } = await at.connect();
    const res = await mcp(at.origin, { Authorization: `Bearer ${access_token}`, Cookie: "a=b", "X-Connected": "made-up", "X-Other": "1", "Last-Event-ID": "1", "MCP-Protocol-Version": "2025-11-25", "Mcp-Method": "tools/list", "Mcp-Not-Yet-Known": "1" });
    expect(res.status).toBe(200);
    const got = JSON.parse(res.headers.get("X-Got")!) as Record<string, string>;
    for (const name of ["authorization", "cookie"]) expect(got).not.toHaveProperty(name);
    expect(got).toEqual({ accept: "application/json, text/event-stream", "content-type": "application/json", "last-event-id": "1", "mcp-protocol-version": "2025-11-25", "mcp-method": "tools/list", "mcp-not-yet-known": "1", "x-connected": access_token.split(":")[1] });
  });

  test("few apps can register, and errors lead only to addresses that are known", async () => {
    const at = await server();
    for (let i = 0; i < 5; i++) await at.register();
    await expect(at.register()).rejects.toThrow("429");
    const odd = await at.get("/authorize?client_id=none&redirect_uri=https://evil.example/&response_type=code");
    expect([odd.status, odd.headers.get("Location")]).toEqual([400, null]);
  });

  test("plain HTTP is moved to HTTPS, except on the developer's own computer", async () => {
    const at = await server();
    const res = await at.mf.dispatchFetch("http://garbage.example.workers.dev/settings?a=1", { redirect: "manual" });
    expect([res.status, res.headers.get("Location")]).toEqual([308, "https://garbage.example.workers.dev/settings?a=1"]);
    expect((await at.mf.dispatchFetch("https://a_b.example/")).status).toBe(404);
  });
});

/** Every tool with what matters about its arguments. Some find nothing, and some aren't right. */
const QUESTIONS: [name: string, args: Record<string, unknown>][] = [
  ["when", { place: "新北市板橋區範例路一段188巷口" }],
  ["when", { place: "板橋區範例路一段110號", collects: "recycling", limit: 2 }],
  ["when", { latitude: 25.095, longitude: 121.5251, radius: 200 }],
  ["when", { place: "樣品路16號對面", city: "taipei" }],
  ["when", { place: "中山區範例路" }],
  ["when", { place: "高雄市鳳山區樣品東街48號" }],
  ["when", { place: "宜蘭縣三星鄉範例五路" }],
  ["when", { latitude: 91, longitude: 0 }],
  ["when", { place: "x".repeat(201) }],
  ["route", { city: "taichung", route: "900-XX", day: "Mon" }],
  ["route", { city: "new-taipei", route: "甲路線晚上" }],
  ["route", { city: "taichung", route: "900-XX", after: "7 pm" }],
  ["route", { city: "atlantis", route: "1" }],
  ["trucks_now", { city: "new-taipei" }],
  ["trucks_now", { city: "taipei" }],
  ["dropoff_taipei", { place: "士林區" }],
  ["dropoff_taipei", { what: "bins", latitude: 25.095, longitude: 121.525 }],
];
const answerOf = async (client: Awaited<ReturnType<Awaited<ReturnType<typeof computer>>["assistant"]>>, name: string, args: Record<string, unknown>) => {
  const { content, isError } = (await client.callTool({ name: `garbage_${name}`, arguments: args })) as { content: { text: string }[]; isError?: boolean };
  // This moment isn't the same for both on a slow computer
  return { name, args, isError: isError === true, text: content.map((c) => c.text.replace(/ \d\d:\d\d in Taiwan/, "").replace(/, in \d+ min/g, "").replace(/reported .+? ago/g, "")) };
};

describe("the same as on a person's own computer", () => {
  test("all tools, with the same answers and the same requests", async () => {
    const [here, there] = [await computer(), await server()];
    for (const { hosts } of [here, there]) hosts.trucks[NEW_TAIPEI] = [truckIn("new-taipei", { at: Date.now(), lat: 25.02, lng: 121.466 })];
    const [mine, theirs] = [await here.assistant(), await there.assistant()];
    expect(theirs.getInstructions()).toBe(mine.getInstructions());
    const { tools } = await mine.listTools();
    expect((await theirs.listTools()).tools).toEqual(tools);
    expect(new Set(QUESTIONS.map(([name]) => `garbage_${name}`))).toEqual(new Set(tools.map((t) => t.name)));
    for (const t of tools) expect(t.annotations, t.name).toEqual({ readOnlyHint: true, openWorldHint: true });
    for (const [name, args] of QUESTIONS) {
      const [a, b] = await Promise.all([answerOf(mine, name, args), answerOf(theirs, name, args)]);
      expect(b).toEqual(a);
    }
    const heard = (hosts: FakeHosts) => hosts.heard.map((h) => `${h.method} ${h.host}${h.path} ${h.headers["user-agent"]} ${h.headers["accept"]}`);
    expect(heard(there.hosts)).toEqual(heard(here.hosts));
    // Which city, and never which place
    for (const h of [...here.hosts.heard, ...there.hosts.heard]) {
      expect(decodeURIComponent(h.path)).not.toMatch(/範例|樣品|25\.09|121\.5/);
      for (const name of ["origin", "referer", "cookie"]) expect(h.headers).not.toHaveProperty(name);
    }
  });

  test("assistants are told to be proactive, and nothing keeps them from routines", async () => {
    const [here, there] = [await computer(), await server()];
    const guide = await (await there.get("/muse.md")).text();
    for (const text of [(await here.assistant()).getInstructions()!, guide]) {
      expect(text).toMatch(/be proactive/i);
      expect(text).toMatch(/without asking first/);
      expect(text).toMatch(/offer a reminder/i);
      // The program doesn't know them, on no day
      expect(text).toMatch(/holiday or a typhoon/);
      expect(text).not.toMatch(/(no|never|not in|don't .*) (a )?(routine|reminder|schedule|summar)|just asked|only when (they|the person|the user) asks?/i);
    }
    const { tools } = await (await here.assistant()).listTools();
    // The server gives the list of tools: one in the guide misses what an update adds, and so does an allow-list
    expect(tools.filter(({ name }) => guide.includes(name))).toEqual([]);
    expect(guide).not.toMatch(/allow-?list|\ballow\s+(?:these|it|them|all|the)\b|allowed for good/i);
    expect(guide).toMatch(/pause the reminder/);
    expect(guide.split("## Check")[1]).toMatch(/offer .*reminder/);
  });

  test("with the newest protocol, and with the one that most assistants still speak", async () => {
    const [here, there] = [await computer(), await server()];
    for (const [mode, version] of [["auto", "2026-07-28"], ["legacy", "2025-11-25"]] as const) {
      for (const client of [await here.assistant({ versionNegotiation: { mode } }), await there.assistant(undefined, { versionNegotiation: { mode } })]) {
        expect(client.getNegotiatedProtocolVersion()).toBe(version);
        expect(await call(client, "when", { place: "基隆市中山區範例路1號" })).toContain("17:35-17:36");
      }
    }
  });

  test("two assistants share the files, and what they need at once is fetched once", async () => {
    const at = await server();
    const [one, two] = [await at.assistant(), await at.assistant()];
    const answers = await Promise.all([one, two, one, two].map((c) => call(c, "when", { place: "基隆市中山區範例路1號" })));
    for (const a of answers) expect(a).toContain("17:35-17:36");
    expect(at.hosts.asked).toEqual(["data-meta", "keelung"]);
  });

  test("the files and a refusal are still there when Cloudflare has ended the server", async () => {
    const at = await server();
    const { access_token } = await at.connect();
    const ask = async (place: string) => call(await at.assistant(access_token), "when", { place });
    await ask("基隆市中山區範例路1號");
    await at.evict();
    expect(await ask("基隆市中山區範例路1號")).toContain("17:35-17:36");
    expect(at.hosts.asked).toEqual(["data-meta", "keelung"]);

    at.hosts.instead = () => ({ status: 429 });
    expect(await ask("宜蘭縣三星鄉範例五路口")).toContain("turned this program's requests away");
    at.hosts.instead = () => undefined;
    await at.restart();
    expect(await ask("宜蘭縣三星鄉範例五路口")).toContain("left alone until");
    expect(await ask("基隆市中山區範例路1號")).toContain("17:35-17:36");
    expect(at.hosts.asked).toEqual(["data-meta", "keelung", "yilan"]);
  });

  test("a live service that never answers costs one wait of 6 seconds, and the questions after it none, also when Cloudflare has ended the server", async () => {
    const at = await server();
    const { access_token } = await at.connect();
    let answer = (): void => undefined;
    at.hosts.instead = () => new Promise((done) => (answer = () => done(undefined)));
    const ask = async () => call(await at.assistant(access_token), "trucks_now", { city: "taichung" });
    const start = performance.now();
    const [first, meanwhile] = await Promise.all([ask(), ask()]);
    const waited = performance.now() - start;
    expect(first).toMatch(/didn't answer\..+ It's asked again after \d\d:\d\d\.$/);
    // One wait and not two, on a slow computer too
    expect(waited).toBeGreaterThan(5_500);
    expect(waited).toBeLessThan(11_500);
    const again = await ask();
    await at.evict();
    // From what's kept. test/live.test.ts has the 15 minutes
    expect([meanwhile, again, await ask()]).toEqual([first, first, first]);
    expect(at.hosts.asked).toEqual([TAICHUNG]);
    answer();
  });

  test("a file that comes after the server has ended is fetched again only when someone asks", async () => {
    const at = await server();
    const { access_token } = await at.connect();
    let ended: Promise<void> | undefined;
    at.hosts.instead = async (h) => {
      if (h.host !== PUBLISHED || h.path.includes("meta") || ended) return undefined;
      await (ended = at.restart());
      return "hang up";
    };
    void call(await at.assistant(access_token), "when", { place: "基隆市中山區範例路1號" }).catch(() => undefined);
    await until("the server to end", () => ended !== undefined);
    await ended;
    expect(await call(await at.assistant(access_token), "when", { place: "基隆市中山區範例路1號" })).toContain("17:35-17:36");
    expect(at.hosts.asked.filter((a) => a === "keelung")).toHaveLength(2);
  });
});

test("writes nothing to a log, and nothing about what was asked to the storage", async () => {
  const at = await server();
  const { access_token } = await at.connect();
  const client = await at.assistant(access_token);
  const PLACES = ["新北市板橋區範例路一段188巷7弄3號", "基隆市中山區我家旁邊"];
  for (const place of PLACES) await call(client, "when", { place });
  await call(client, "when", { latitude: 25.09512, longitude: 121.52512 });
  // What usually makes programs write to a log: a wrong token, a wrong PIN, wrong questions, and answers that nobody understands
  await mcp(at.origin, { Authorization: "Bearer wrong" });
  await fetch(`${at.origin}/token`, { method: "POST", body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: "a:b:c" }) });
  await fetch(`${at.origin}/mcp`, { method: "POST", headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json", Accept: "application/json, text/event-stream" }, body: "{" });
  await at.send("/settings", { pin: "000000" });
  at.hosts.instead = () => ({ body: "[<html>" });
  await call(client, "when", { place: "宜蘭縣三星鄉範例五路" });
  at.hosts.instead = () => "hang up";
  await call(client, "trucks_now", { city: "taichung" });
  expect(at.logs).toEqual([]);

  await at.mf.dispose();
  const saved = onDisk(at.folder);
  expect(saved).toContain("CREATE TABLE files");
  const bytes = (text: string) => Buffer.from(text, "utf8").toString("latin1");
  expect(saved).toContain("new-taipei-trash-collection-points");
  for (const secret of ["188巷7弄", "我家旁邊", "25.0951", "121.5251", access_token, `"${PIN}"`]) expect(saved, secret).not.toContain(bytes(secret));
});
