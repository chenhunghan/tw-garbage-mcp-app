/**
 * What a person's own computer gives: one folder with a SQLite file, and a lock.
 * Several processes use them at once, one for each assistant.
 */
import { chmodSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { type Database, Kept } from "../kept.ts";
import { Tell } from "../tell.ts";

export const DIRECTORY_VARIABLE = "TW_GARBAGE_MCP_APP_DIR";

/** Not imported at the top: older Node versions don't have it, and some that do print a warning when it loads. */
function sqlite(): typeof import("node:sqlite") {
  const warn = process.emitWarning;
  process.emitWarning = () => undefined;
  try {
    const found = process.getBuiltinModule?.("node:sqlite");
    if (found) return found;
  } finally {
    process.emitWarning = warn;
  }
  throw new Tell(`It needs Node.js 22.19 or newer, and this is ${process.version}. Get the newest from https://nodejs.org.`);
}

/** The folder for everything this program keeps, readable by this user only. */
export function openFolder(): string {
  const folder = resolve(process.env[DIRECTORY_VARIABLE] ?? join(homedir(), ".tw-garbage-mcp-app"));
  process.umask(0o077);
  mkdirSync(folder, { recursive: true });
  if (process.platform !== "win32") chmodSync(folder, 0o700);
  return folder;
}

const errorOf = (err: unknown): number => ((err as { errcode?: number }).errcode ?? 0) & 0xff;

/** Runs while no other process on this computer holds the lock. The system lets go of it when a process ends, however it ends. */
export async function locked<T>(file: string, run: () => Promise<T>, waitMs = 60_000): Promise<T> {
  const db = new (sqlite().DatabaseSync)(file);
  try {
    for (const end = Date.now() + waitMs; ; await delay(40 + Math.random() * 40)) {
      try {
        db.exec("BEGIN EXCLUSIVE");
        break;
      } catch (err) {
        if (errorOf(err) !== 5) throw err;
        if (Date.now() > end) throw new Tell("Another assistant on this computer is still fetching the stops. Try again in a minute.");
      }
    }
    return await run();
  } finally {
    db.close();
  }
}

/** With a file, or in memory only when there's none. */
export function openKept(file = ":memory:", now?: () => number): { kept: Kept; database: Database; close(): void } {
  const db = new (sqlite().DatabaseSync)(file);
  const database: Database = {
    all: (sql, ...values) => db.prepare(sql).all(...values) as Record<string, unknown>[],
    run: (sql, ...values) => Number(db.prepare(sql).run(...values).changes),
    whole(work) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const result = work();
        db.exec("COMMIT");
        return result;
      } catch (err) {
        try {
          db.exec("ROLLBACK");
        } catch {
          // SQLite has already done it
        }
        throw err;
      }
    },
  };
  try {
    db.exec("PRAGMA busy_timeout = 10000");
    return { kept: new Kept(database, undefined, now), database, close: () => db.close() };
  } catch (err) {
    db.close();
    // The file isn't a database any more
    if ([11, 26].includes(errorOf(err))) throw new Tell("The file with the stops is damaged. Delete it with the command reset.");
    throw err;
  }
}
