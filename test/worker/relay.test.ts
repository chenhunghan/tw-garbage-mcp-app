/** Requests to the cities' services leave from the Worker's `fetch` handler, which is in Taiwan, and not from the object. */
import { request } from "node:http";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { afterEach, describe, expect, test, vi } from "vitest";
import { Files, type Kind, MOST_FILES } from "../../src/data/files.ts";
import { NoAnswer } from "../../src/data/send.ts";
import { Live } from "../../src/live.ts";
import { type Relay, relayed, through } from "../../src/worker/relay.ts";
import { NEW_TAIPEI, PUBLISHED, TAICHUNG } from "../emulator/hosts.ts";
import { truckIn } from "../emulator/samples.ts";
import { call } from "../support/computer.ts";
import { server } from "../support/server.ts";
import { memory, until } from "../support/setup.ts";

vi.mock("cloudflare:workers", () => ({ waitUntil: () => undefined }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const PAGE = `https://${PUBLISHED}/a.json`;
const LIMITS = { ms: 20_000, bytes: 1000, again: () => true };
const KEELUNG = { place: "基隆市中山區範例路1號" };
const FOUND = "17:35-17:36";
const gone = () => Promise.reject(new Error("The handler is gone"));
/** As Cloudflare gives it to the object */
function given(send: Relay) {
  const letGo = vi.fn();
  const given = vi.fn();
  const over = (dispose: () => void) => Object.assign((...r: Parameters<Relay>) => send(...r), { [Symbol.dispose]: dispose });
  return { letGo, given, relay: Object.assign(over(given), { dup: () => over(letGo) }) as Relay };
}
const by = (send: Relay, run: () => Promise<unknown>) => through(given(send).relay, async () => Response.json(await run())).then((r) => r.json());
const urls = (at: Awaited<ReturnType<typeof server>>) => at.hosts.heard.map((h) => `https://${h.host}${h.path}`);
/** An answer that breaks off after its first bytes */
const broken = (status = 200) => new Response(new ReadableStream({ start: (c) => (c.enqueue(new TextEncoder().encode("[")), c.error(new Error("gone"))) }), { status });

describe("on the built server", () => {
  test.each(["auto", "legacy"] as const)("every request leaves from the handler: the files and the live positions (%s)", async (mode) => {
    const at = await server({ lasts: Infinity });
    at.hosts.trucks[NEW_TAIPEI] = [truckIn("new-taipei", { at: Date.now(), lat: 25.02, lng: 121.466 })];
    const client = await at.assistant(undefined, { versionNegotiation: { mode } });
    expect(await call(client, "when", KEELUNG)).toContain(FOUND);
    expect(await call(client, "trucks_now", { city: "new-taipei" })).toContain("XXX-0001");
    // One that leads elsewhere comes back as it is, too
    at.hosts.instead = () => ({ status: 302, headers: { Location: "https://elsewhere.example/" } });
    expect(await call(client, "trucks_now", { city: "taichung" })).toContain("answered with something else");
    expect(new Set(at.hosts.heard.map((h) => h.host))).toEqual(new Set([PUBLISHED, NEW_TAIPEI, TAICHUNG]));
    expect(at.logs).toEqual(urls(at));
  });

  test("a big city's file comes through whole, as from the object", async () => {
    const [at, other] = [await server({ lasts: Infinity }), await server({ lasts: 0 })];
    const answers = await Promise.all(
      [at, other].map(async (s) => {
        const name = "keelung-trash-collection-points";
        s.hosts.files[name] = `[${" ".repeat(9_000_000)}${s.hosts.files[name]!.trim().slice(1)}`;
        return call(await s.assistant(), "when", KEELUNG);
      }),
    );
    for (const answer of answers) expect(answer).toContain(FOUND);
    expect([at.logs.length, other.logs.length]).toEqual([2, 0]);
  });

  test("once the handler is gone, the rest is asked from the object, each once", async () => {
    const at = await server({ lasts: 1 });
    expect(await call(await at.assistant(), "when", KEELUNG)).toContain(FOUND);
    expect(at.logs).toHaveLength(1);
    expect(at.hosts.asked).toEqual(["data-meta", "keelung"]);
  });

  test("a no that came by way of the handler holds, for the files and for the live positions", async () => {
    const at = await server({ lasts: Infinity });
    const client = await at.assistant();
    at.hosts.instead = () => ({ status: 403, body: "<html>no</html>" });
    for (let i = 0; i < 2; i++) {
      expect(await call(client, "when", KEELUNG)).toContain("turned this program's requests away");
      expect(await call(client, "trucks_now", { city: "taichung" })).toContain("turned this program's request away");
    }
    expect(at.hosts.asked).toEqual(["data-meta", TAICHUNG]);
    expect(at.logs).toEqual(urls(at));
  });

  test("an assistant that hangs up while a file is on its way doesn't make it asked for twice", async () => {
    const at = await server({ lasts: Infinity });
    const { access_token } = await at.connect();
    let go = (): void => undefined;
    const held = new Promise<undefined>((resolve) => (go = () => resolve(undefined)));
    at.hosts.instead = (h) => (h.path.includes("keelung") ? held : undefined);
    // The token is for the server's usual address
    const headers = { Host: new URL(at.origin).host, Authorization: `Bearer ${access_token}`, "Content-Type": "application/json", Accept: "application/json, text/event-stream" };
    const left = request(new URL("/mcp", await at.direct()).href, { method: "POST", headers }).on("error", () => undefined);
    left.end(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "garbage_when", arguments: KEELUNG } }));
    await until("the file to be asked for", () => at.hosts.asked.includes("keelung"));
    left.socket!.resetAndDestroy();
    // Long enough for the server to notice
    await new Promise((r) => setTimeout(r, 300));
    const second = call(await at.assistant(access_token), "when", KEELUNG);
    go();
    expect(await second).toContain(FOUND);
    expect(at.hosts.asked).toEqual(["data-meta", "keelung"]);
    expect(at.logs).toEqual(urls(at));
  });

  test("the version before can still ask while an update is under way", async () => {
    const at = await server();
    const objects = await at.mf.getDurableObjectNamespace("GARBAGE");
    const object = objects.get(objects.idFromName("owner"));
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "garbage_when", arguments: KEELUNG } });
    const answer = await object.fetch(`${at.origin}/mcp`, { method: "POST", body, headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" } });
    expect(await answer.text()).toContain(FOUND);
    expect(at.hosts.asked).toEqual(["data-meta", "keelung"]);
  });
});

describe("the relay", () => {
  test("whoever waits for what another one asked gets it, though that one's handler is gone", async () => {
    const direct = vi.fn(async () => new Response("[]"));
    vi.stubGlobal("fetch", direct);
    const live = new Live(memory().kept, relayed);
    let leave = () => {};
    const left = new Promise<void>((resolve) => (leave = resolve));
    const second = vi.fn(async () => new Response("[2]"));
    const answers = Promise.all([by(async () => left.then(gone), () => live.trucks("taichung")), by(second, () => live.trucks("taichung"))]);
    leave();
    expect(await answers).toEqual([[], []]);
    expect(direct).toHaveBeenCalledOnce();
    expect(second).not.toHaveBeenCalled();
  });

  test("each one that waits in the queue asks by way of its own handler", async () => {
    vi.stubGlobal("fetch", vi.fn(gone));
    const { kept, database } = memory();
    let last: Promise<unknown> = Promise.resolve();
    const files = new Files(kept, database, relayed, (run) => {
      const next = last.then(run);
      last = next.catch(() => undefined);
      return next;
    });
    const kind = (name: string): Kind<unknown> => ({ name, dates: name, read: JSON.parse });
    const asked: string[] = [];
    const handler = (who: string): Relay => async (url) => {
      if (url) asked.push(`${who} ${new URL(url).pathname}`);
      return new Response(url?.includes("meta") ? "{}" : "[]");
    };
    await Promise.all(["one", "two"].map((who) => by(handler(who), () => files.get(kind(who)))));
    expect(asked).toEqual(["one /data-meta.json", "one /one.json", "two /two.json"]);
  });

  test("an answer that breaks off with its handler is asked for again, once", async () => {
    const direct = vi.fn(async () => new Response("whole"));
    vi.stubGlobal("fetch", direct);
    let there = true;
    const relay: Relay = async (url) => {
      if (url) return broken();
      return there ? undefined : gone();
    };
    // The service's own fault: that's no answer
    await expect(by(relay, () => relayed(PAGE, LIMITS))).rejects.toBeInstanceOf(NoAnswer);
    expect(direct).not.toHaveBeenCalled();
    there = false;
    expect(await by(relay, () => relayed(PAGE, LIMITS))).toMatchObject({ body: "whole" });
    expect(direct).toHaveBeenCalledOnce();
  });

  test.each([403, 429])("a %i whose page was lost with the handler is still a no, and nothing is asked again", async (status) => {
    const direct = vi.fn(async () => new Response("[]"));
    vi.stubGlobal("fetch", direct);
    const live = new Live(memory().kept, relayed);
    const handler = vi.fn(async (url?: string) => (url ? broken(status) : gone()));
    for (let i = 0; i < 2; i++) await expect(by(handler, () => live.trucks("taichung"))).rejects.toThrow("turned this program's request away");
    expect(handler).toHaveBeenCalledOnce();
    expect(direct).not.toHaveBeenCalled();
  });

  test("what's asked for again counts, and the limits hold for it too", async () => {
    const direct = vi.fn(async () => new Response("[]"));
    vi.stubGlobal("fetch", direct);
    const clock = { now: Date.parse("2026-12-24T02:00:00Z") };
    const { kept, database } = memory(() => clock.now);
    const files = new Files(kept, database, relayed, (run) => run());
    const live = new Live(kept, relayed);
    const left = (what: string, most: number, ms: number) => {
      let n = 0;
      while (kept.allow({ what, most, ms }).ok) n++;
      return n;
    };
    expect(await by(gone, () => live.trucks("taichung"))).toEqual([]);
    expect(left("live taichung", 60, 3_600_000)).toBe(58);
    // Only one more is allowed, and that one is lost
    for (let i = 1; i < MOST_FILES; i++) kept.allow({ what: "files", most: MOST_FILES, ms: 86_400_000 });
    await expect(by(gone, () => files.get({ name: "a", dates: "a", read: JSON.parse }))).rejects.toThrow("It didn't answer");
    expect(direct).toHaveBeenCalledOnce();
  });

  test.each([
    ["gzip", gzipSync],
    ["br", brotliCompressSync],
  ])("a body packed with %s is unpacked in the object, and its size counts unpacked", async (how, pack) => {
    const direct = vi.fn();
    vi.stubGlobal("fetch", direct);
    const packed = (text: string) => async (url?: string) => (url ? new Response(pack(text), { headers: { "Content-Encoding": how, "Last-Modified": "x" } }) : undefined);
    expect(await by(packed("臺北市"), () => relayed(PAGE, LIMITS))).toMatchObject({ body: "臺北市", headers: { "last-modified": "x" } });
    await expect(by(packed("x".repeat(LIMITS.bytes + 1)), () => relayed(PAGE, LIMITS))).rejects.toBeInstanceOf(NoAnswer);
    await expect(by(async (url) => (url ? new Response("not packed", { headers: { "Content-Encoding": how } }) : undefined), () => relayed(PAGE, LIMITS))).rejects.toBeInstanceOf(NoAnswer);
    expect(direct).not.toHaveBeenCalled();
  });

  test("no answer, and one that's too long, are that, and no reason to ask again", async () => {
    const direct = vi.fn();
    vi.stubGlobal("fetch", direct);
    for (const answer of [undefined, new Response("x".repeat(LIMITS.bytes + 1))]) await expect(by(async (url) => (url ? answer : undefined), () => relayed(PAGE, LIMITS))).rejects.toBeInstanceOf(NoAnswer);
    expect(direct).not.toHaveBeenCalled();
  });

  test("a handler that's lost without a word keeps nobody waiting, and isn't asked again", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", async () => new Response("from the object"));
    const lost = vi.fn(() => new Promise<never>(() => undefined));
    const said = by(lost, async () => {
      await relayed(PAGE, LIMITS);
      return relayed(PAGE, LIMITS);
    });
    await vi.advanceTimersByTimeAsync(LIMITS.ms + 5000);
    expect(await said).toMatchObject({ body: "from the object" });
    // The page, and whether it's still there
    expect(lost).toHaveBeenCalledTimes(2);
  });

  test("the function is kept until a streamed answer has ended, and then given back", async () => {
    const { relay, letGo, given: first } = given(async () => new Response("late"));
    let go = () => {};
    const held = new Promise<void>((resolve) => (go = resolve));
    const answer = await through(relay, async () => {
      const { readable, writable } = new TransformStream();
      void (async () => {
        await held;
        const { body } = await relayed(PAGE, LIMITS);
        const writer = writable.getWriter();
        await writer.write(new TextEncoder().encode(body));
        await writer.close();
      })();
      return new Response(readable, { status: 201, headers: { "X-A": "b" } });
    });
    expect([answer.status, answer.headers.get("X-A")]).toEqual([201, "b"]);
    expect(first).toHaveBeenCalledOnce();
    expect(letGo).not.toHaveBeenCalled();
    go();
    expect(await answer.text()).toBe("late");
    expect(letGo).toHaveBeenCalledOnce();

    const other = given(async () => undefined);
    await through(other.relay, async () => new Response(null, { status: 202 }));
    await expect(through(other.relay, () => Promise.reject(new Error("no")))).rejects.toThrow("no");
    expect(other.letGo).toHaveBeenCalledTimes(2);
  });

  test("the function is given back when the assistant hangs up, but not before what's on its way is there", async () => {
    const endless = () => new Response(new ReadableStream({ start: (c) => c.enqueue(new Uint8Array(3)) }));
    // At once, and once something is there for it
    for (const ms of [0, 5]) {
      const { relay, letGo } = given(async () => undefined);
      const answer = await through(relay, async () => endless());
      if (ms) await new Promise((r) => setTimeout(r, ms));
      await answer.body!.cancel();
      expect(letGo).toHaveBeenCalledOnce();
    }

    vi.stubGlobal("fetch", async () => new Response("from the object"));
    let arrive = () => {};
    const { relay, letGo } = given(() => new Promise((resolve) => (arrive = () => resolve(new Response("from the handler")))));
    let work: Promise<string[]> | undefined;
    const answer = await through(relay, async () => {
      work = (async () => [(await relayed(PAGE, LIMITS)).body, (await relayed(PAGE, LIMITS)).body])();
      return endless();
    });
    await answer.body!.cancel();
    expect(letGo).not.toHaveBeenCalled();
    arrive();
    // The next one has no handler any more
    expect(await work).toEqual(["from the handler", "from the object"]);
    expect(letGo).toHaveBeenCalledOnce();
  });
});
