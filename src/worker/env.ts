import type { OAuthHelpers } from "@cloudflare/workers-oauth-provider";
import { randomBytes } from "node:crypto";
import { Keys } from "./keys.ts";
import type { Garbage } from "./object.ts";

export interface Env {
  /** Asked for before an assistant is connected and before the settings open */
  OWNER_PIN?: string;
  /** Set by the build while a copy has no update workflow: "owner/repo#branch", or "unknown" */
  UPDATES_OFF?: string;
  GARBAGE: DurableObjectNamespace<Garbage>;
  /** The connected assistants */
  OAUTH_KV: KVNamespace;
  OAUTH_PROVIDER: OAuthHelpers;
}

/**
 * Never change the names: another name is a new, empty object. Made close to
 * Taiwan, where the person is. It stays where it was first made. Requests to the
 * cities' services leave from the Worker (relay.ts).
 */
const object = (env: Env, name: string) => env.GARBAGE.get(env.GARBAGE.idFromName(name), { locationHint: "apac-ne" });
/** The one that does everything. */
export const mine = (env: Env) => object(env, "owner");

/** Never the promise: the request that made it can end first, and then the others would wait for ever */
let keys: Keys | undefined;
/** With a key that the server made at first use, and keeps in an object of its own. */
export async function keysOf(env: Env): Promise<Keys> {
  return (keys ??= new Keys(await object(env, "keyring").madeKey()));
}
export const newKey = (): string => randomBytes(32).toString("hex");
