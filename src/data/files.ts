/**
 * The files with the stops. taiwan-garbage-truck-map collects them from the
 * cities' open data and publishes them for its website, one for each city. This
 * fetches only the files of cities that are asked about, keeps each as it came,
 * packed, and asks once a day at most whether there's a newer one.
 */
import { gunzipSync, gzipSync } from "node:zlib";
import type { Database, Kept } from "../kept.ts";
import { Tell } from "../tell.ts";
import { sayMoment } from "../when.ts";
import { type Answer, NoAnswer, pauseOf, type Send } from "./send.ts";

export const HOST = "garbage.yukai.dev";
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
/** The biggest is 8.3 MB, unpacked (December 2026) */
export const MOST_BYTES = 20_000_000;
/** All the files there are, and a few more */
export const MOST_FILES = 40;
/** So much text, as it came, stays ready in memory: the two biggest cities. docs/measured.md says what that takes */
const IN_MEMORY = 16_000_000;

/** When the file's content last changed, and when its makers last compared it with the city's */
interface Dates {
  changed?: string;
  checked?: string;
}
interface About extends Dates {
  got: number;
}
export interface File<T> {
  value: T;
  /** When it was last compared with the city's own data, as well as we know */
  checked: number;
  changed?: number;
  /** Why this is an old copy, if it is */
  old?: string;
}
/** How one file is read. Throws when it isn't what we know, and then it isn't kept. */
export interface Kind<T> {
  name: string;
  /** Its name in the list of dates */
  dates: string;
  read(json: string): T;
}

/** Without it, or when it's built in another way, a copy is good for a day. */
function datesIn(json: string): Record<string, Dates> {
  let found: unknown;
  try {
    found = JSON.parse(json);
  } catch {
    return {};
  }
  const text = (value: unknown) => (typeof value === "string" ? value : undefined);
  return Object.fromEntries(Object.entries(found as Record<string, Record<string, unknown> | null>).map(([name, d]) => [name, { changed: text(d?.["updatedAt"]), checked: text(d?.["checkedAt"]) }]));
}

const date = (text: string | undefined): number | undefined => (text === undefined || Number.isNaN(Date.parse(text)) ? undefined : Date.parse(text));

export class Files {
  private kept: Kept;
  private db: Database;
  private send: Send;
  private alone: <T>(run: () => Promise<T>) => Promise<T>;
  /** The ones used last, the newest at the end */
  private ready = new Map<string, { got: number; size: number; value: unknown }>();

  constructor(kept: Kept, db: Database, send: Send, alone: <T>(run: () => Promise<T>) => Promise<T>) {
    this.kept = kept;
    this.db = db;
    this.send = send;
    this.alone = alone;
    db.run("CREATE TABLE IF NOT EXISTS files (name TEXT PRIMARY KEY, about TEXT NOT NULL, packed BLOB NOT NULL)");
  }

  async get<T>(kind: Kind<T>): Promise<File<T>> {
    let about = this.about(kind.name);
    let dates = this.dates(kind);
    let problem: string | undefined;
    if (!about || !this.isNew(about, dates)) {
      // Another assistant may have fetched it while this one waited
      problem = await this.alone(async () => {
        try {
          about = this.about(kind.name);
          if (this.kept.get("dates") === undefined) await this.askDates(about !== undefined);
          dates = this.dates(kind);
          if (!about || !this.isNew(about, dates)) await this.fetch(kind, dates);
          return undefined;
        } catch (err) {
          if (!(err instanceof Tell) || !this.about(kind.name)) throw err;
          return err.message;
        }
      });
      about = this.about(kind.name)!;
      dates = this.dates(kind);
    }
    const now = about.changed !== undefined && about.changed === dates?.changed ? dates : about;
    return { value: this.value(kind, about), checked: date(now.checked) ?? date(about.checked) ?? about.got, ...(date(now.changed) !== undefined && { changed: date(now.changed) }), ...(problem && { old: problem }) };
  }

  private isNew = (about: About, dates: Dates | undefined): boolean => (about.changed !== undefined && dates?.changed !== undefined ? about.changed === dates.changed : dates !== undefined && this.kept.now() - about.got < DAY);

  private about(name: string): About | undefined {
    const row = this.db.all("SELECT about FROM files WHERE name = ?", name)[0];
    return row && (JSON.parse(String(row["about"])) as About);
  }
  /** Undefined when it's time to ask for them again */
  private dates = (kind: Kind<unknown>): Dates | undefined => {
    const all = this.kept.get<Record<string, Dates>>("dates");
    return all && (all[kind.dates] ?? {});
  };

  private value<T>(kind: Kind<T>, { got }: About): T {
    const had = this.ready.get(kind.name);
    if (had?.got === got) {
      this.ready.delete(kind.name);
      this.ready.set(kind.name, had);
      return had.value as T;
    }
    const packed = this.db.all("SELECT packed FROM files WHERE name = ?", kind.name)[0]?.["packed"] as Uint8Array;
    const text = gunzipSync(packed, { maxOutputLength: MOST_BYTES }).toString("utf8");
    return this.remember(kind.name, got, text.length, () => kind.read(text));
  }
  /** Lets the oldest go first, so that never more than IN_MEMORY and the one being read are there at once. */
  private remember<T>(name: string, got: number, size: number, read: () => T): T {
    this.ready.delete(name);
    let room = IN_MEMORY - size;
    for (const [other, { size: its }] of [...this.ready].reverse()) if ((room -= its) < 0) this.ready.delete(other);
    const value = read();
    this.ready.set(name, { got, size, value });
    return value;
  }

  private async askDates(had: boolean): Promise<void> {
    const { status, body } = await this.ask("data-meta.json", 1_000_000, had);
    this.kept.put("dates", status === 404 ? {} : datesIn(body), DAY);
  }

  private async fetch<T>(kind: Kind<T>, dates: Dates | undefined): Promise<void> {
    const had = this.about(kind.name) !== undefined;
    this.stillAway(kind.name, had);
    const { status, body, headers } = await this.ask(`${kind.name}.json`, MOST_BYTES, had);
    if (status === 404) throw this.away(kind.name, "It doesn't have this file any more (status 404).", had);
    const got = this.kept.now();
    try {
      this.remember(kind.name, got, body.length, () => kind.read(body));
    } catch {
      throw this.away(kind.name, "The file has changed in a way this program doesn't understand.", had);
    }
    this.kept.remove(`away ${kind.name}`);
    // A cache on the way can still have the file from before: then it's asked for again tomorrow
    const before = date(headers["last-modified"]) !== undefined && date(dates?.changed) !== undefined && date(headers["last-modified"])! < date(dates?.changed)!;
    // Without a date from the list, nobody knows more than when the file was made
    const about: About = { ...(!before && dates), checked: (before ? undefined : dates?.checked) ?? headers["last-modified"], got };
    this.db.run("INSERT OR REPLACE INTO files VALUES (?, ?, ?)", kind.name, JSON.stringify(about), gzipSync(body));
  }

  /** `had`: there's a copy to answer from, so a host in trouble can be left alone for longer. A 404 is an answer: the other files can still be there. */
  private async ask(file: string, bytes: number, had: boolean): Promise<Answer> {
    const now = this.kept.now();
    const no = this.kept.get<{ until: number }>("host said no");
    if (no) throw new Tell(`${HOST} turned this program's requests away, so it's left alone until ${sayMoment(no.until)}, Taiwan time.`);
    this.stillAway("host", had);
    const count = () => this.kept.allow({ what: "files", most: MOST_FILES, ms: DAY });
    const allowed = count();
    if (!allowed.ok) throw new Tell(`This program fetches ${MOST_FILES} files a day at most. It can go on after ${sayMoment(now + allowed.waitMs)}, Taiwan time.`);
    let answer: Answer;
    try {
      answer = await this.send(`https://${HOST}/${file}`, { ms: 25_000, bytes, again: () => count().ok });
    } catch (err) {
      if (err instanceof NoAnswer) throw this.away("host", "It didn't answer.", had);
      throw err;
    }
    const pause = pauseOf(answer, now);
    if (pause !== undefined) {
      this.kept.put("host said no", { until: now + pause }, pause);
      return this.ask(file, bytes, had);
    }
    // Its firewall, or a page in place of the file
    if (answer.status !== 404 && (answer.status !== 200 || !/^\s*[[{]/.test(answer.body.slice(0, 100)))) throw this.away("host", `It answered without the data (status ${answer.status}).`, had);
    this.kept.remove("away host");
    return answer;
  }

  /** Remembers what's in trouble: the host, or only one file. */
  private away(what: string, why: string, had: boolean): Tell {
    this.kept.put(`away ${what}`, { at: this.kept.now(), why }, HOUR);
    return this.sayAway(why, had);
  }
  private stillAway(what: string, had: boolean): void {
    const away = this.kept.get<{ at: number; why: string }>(`away ${what}`);
    if (away && this.kept.now() - away.at < (had ? HOUR : MINUTE)) throw this.sayAway(away.why, had);
  }
  /** When it's asked again depends on who asks: another city may have a copy. */
  private sayAway = (why: string, had: boolean): Tell => new Tell(`The stops come from ${HOST}. ${why} ${had ? "It's asked again in an hour." : "Try again in a few minutes."}`);
}
