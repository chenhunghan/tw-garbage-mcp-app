/**
 * The one object that does everything: it fetches and keeps the cities'
 * stops, and answers the assistants. There's one named "owner", and a second
 * one, "keyring", that only keeps the key.
 */
import { DurableObject } from "cloudflare:workers";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { type Database, Kept } from "../kept.ts";
import { Answers } from "../answers.ts";
import { Files } from "../data/files.ts";
import { Live } from "../live.ts";
import { createServer } from "../server.ts";
import { type Env, keysOf, newKey } from "./env.ts";
import { type Relay, relayed, through } from "./relay.ts";
import { type Connecting, Vault } from "./vault.ts";

/** Which assistant asks, added by index.ts once its token was checked */
export const GRANT = "X-Connected";

/** The SDK's own logger writes to the console */
const QUIET = { debug: () => undefined, info: () => undefined, warn: () => undefined, error: () => undefined };

function databaseOf(storage: DurableObjectStorage): Database {
  // Cloudflare gives and takes bytes as ArrayBuffer, the other parts of the program use Uint8Array
  const all: Database["all"] = (sql, ...values) =>
    storage.sql
      .exec(sql, ...values.map((v) => (v instanceof Uint8Array ? new Uint8Array(v).buffer : v)))
      .toArray()
      .map((row) => Object.fromEntries(Object.entries(row).map(([name, v]) => [name, v instanceof ArrayBuffer ? new Uint8Array(v) : v])));
  return {
    all,
    run(sql, ...values) {
      all(sql, ...values);
      return Number(all("SELECT changes() AS n")[0]?.["n"]);
    },
    whole: (work) => storage.transactionSync(work),
  };
}

/** One at a time, in the order they came. */
function queue(): <T>(run: () => Promise<T>) => Promise<T> {
  let last: Promise<unknown> = Promise.resolve();
  return (run) => {
    const next = last.then(run);
    last = next.catch(() => undefined);
    return next;
  };
}

interface Parts {
  kept: Kept;
  vault: Vault;
  answers: Answers;
}

export class Garbage extends DurableObject<Env> {
  private parts: Promise<Parts> | undefined;

  /** Only asked of the object "keyring". Made at first use, and the same ever after. */
  madeKey(): string {
    const kept = new Kept(databaseOf(this.ctx.storage));
    if (kept.get("key") === undefined) kept.put("key", newKey());
    return kept.get<string>("key")!;
  }

  private open(): Promise<Parts> {
    this.parts ??= keysOf(this.env).then((keys) => {
      const database = databaseOf(this.ctx.storage);
      const kept = new Kept(database, keys);
      return { kept, vault: new Vault(kept, keys, this.env.OWNER_PIN), answers: new Answers(new Files(kept, database, relayed, queue()), new Live(kept, relayed)) };
    });
    this.parts.catch(() => (this.parts = undefined));
    return this.parts;
  }

  /** An assistant's request, already checked by index.ts. */
  answer(request: Request, relay: Relay): Promise<Response> {
    return through(relay, () => this.fetch(request));
  }
  /** Also called by the version before, while an update is under way. */
  override async fetch(request: Request): Promise<Response> {
    const { vault, answers } = await this.open();
    if (vault.isDisconnected(request.headers.get(GRANT) ?? "")) return new Response(null, { status: 401 });
    return createMcpHandler(() => createServer(answers), { logger: QUIET }).fetch(request);
  }

  // For the pages

  async checkPin(typed: string, address: string) {
    return (await this.open()).vault.checkPin(typed, address);
  }
  async allow(...limits: Parameters<Kept["allow"]>) {
    return (await this.open()).kept.allow(...limits);
  }
  async settingsRound() {
    return (await this.open()).vault.settingsRound();
  }
  async closeSettings() {
    (await this.open()).vault.closeSettings();
  }
  async connecting(what: Connecting) {
    return (await this.open()).vault.connecting(what);
  }
  async connection(id: string, browser: string) {
    return (await this.open()).vault.connection(id, browser);
  }
  async connected(id: string) {
    return (await this.open()).vault.connected(id);
  }
  async disconnect(grant: string) {
    (await this.open()).vault.disconnect(grant);
  }
  async areDisconnected(grants: string[]) {
    const { vault } = await this.open();
    return grants.map(vault.isDisconnected);
  }
}
