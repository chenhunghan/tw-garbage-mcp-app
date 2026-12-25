/**
 * Where trucks are right now. Only New Taipei and Taichung publish it for
 * everyone. The whole feed is asked for, so the city doesn't learn which place
 * a person means. The shapes of the feeds, and how a truck is joined to its
 * route, come from taiwan-garbage-truck-map (see THIRD_PARTY.md).
 */
import { CITIES, type CityId } from "./cities.ts";
import { type Answer, NoAnswer, pauseOf, type Send } from "./data/send.ts";
import type { Kept } from "./kept.ts";
import { metres, type Position } from "./stops/find.ts";
import type { Stop } from "./stops/read.ts";
import { tidy } from "./stops/text.ts";
import { Tell } from "./tell.ts";
import { sayMoment } from "./when.ts";

export const LIVE = ["new-taipei", "taichung"] as const satisfies CityId[];
export type LiveCity = (typeof LIVE)[number];
export const isLive = (city: CityId): city is LiveCity => (LIVE as readonly CityId[]).includes(city);

const URLS: Record<LiveCity, string> = {
  "new-taipei": "https://data.ntpc.gov.tw/api/datasets/28ab4122-60e1-4065-98e5-abccb69aaca6/json?page=0&size=5000",
  taichung: "https://newdatacenter.taichung.gov.tw/api/v1/no-auth/resource.download?rid=c923ad20-2ec6-43b9-b3ab-54527e99f7bc",
};
/** Tried once from Europe in December 2026: no answer in three minutes */
const FROM_ABROAD = " It may answer only inside Taiwan: it didn't from abroad when this program was made.";

const MINUTE = 60_000;
/** A feed is used again for this long */
export const FRESH_MS = 45_000;
/** After an older report, a truck is parked or has lost its signal */
export const MOST_AGE_MS = 10 * MINUTE;
/** So long nothing is asked after no answer: waiting for one takes seconds each time */
const AWAY_MS = 15 * MINUTE;
const LIMITS = { ms: 6000, bytes: 5_000_000 };
const PER_HOUR = 60;

export interface Truck extends Position {
  plate: string;
  /** What its route is known by in the stops: a number in New Taipei, the plate in Taichung */
  key: string;
  /** When it reported this position */
  at: number;
  /** The address that the city found for the position */
  near: string;
}

/** Plates are written with and without the dash */
export const plateKey = (plate: string): string => plate.replace(/[\s-]/g, "").toUpperCase();
export const keyOf = (city: LiveCity, route: string): string => (city === "new-taipei" ? (route.split(" ")[0] ?? "") : plateKey(route));

/** "2026/12/05 20:58:01" in New Taipei, "20261205T205439" in Taichung. Both are Taiwan's time. */
export function momentOf(value: string): number | undefined {
  const m = /^(\d{4})\/(\d\d?)\/(\d\d?) (\d\d?):(\d\d):(\d\d)$/.exec(value) ?? /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)$/.exec(value);
  if (!m) return undefined;
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number) as [number, number, number, number, number, number];
  return Date.UTC(y, mo - 1, d, h - 8, mi, s);
}

/** The newest position of each truck. Throws when it isn't a list, or when no row is understood: that isn't "no trucks". */
export function trucksIn(city: LiveCity, json: string): Truck[] {
  const rows = JSON.parse(json) as unknown;
  if (!Array.isArray(rows)) throw new Error("Not a list");
  const trucks = new Map<string, Truck>();
  let understood = 0;
  for (const row of rows as (Record<string, unknown> | null)[]) {
    const text = (name: string) => (typeof row?.[name] === "string" || typeof row?.[name] === "number" ? tidy(String(row[name])) : "");
    const position = city === "new-taipei" ? [text("latitude"), text("longitude")] : [text("Y"), text("X")];
    const [lat, lng] = position.map(Number) as [number, number];
    const plate = text("car");
    const key = city === "new-taipei" ? text("lineid") : plateKey(plate);
    const at = momentOf(text("time"));
    // Also without a signal, at 0, 0, and on no route
    if (plate && at !== undefined && position.every((p) => p && Number.isFinite(Number(p))) && (city === "taichung" || row?.["lineid"] !== undefined)) understood++;
    if (!plate || !key || at === undefined || !(lat > 21 && lat < 27 && lng > 117 && lng < 123)) continue;
    if ((trucks.get(plate)?.at ?? 0) < at) trucks.set(plate, { plate, key, at, lat, lng, near: text("location").slice(0, 60) });
  }
  if (rows.length && !understood) throw new Error("No row is understood");
  return [...trucks.values()];
}

export class Live {
  private kept: Kept;
  private send: Send;
  private recent = new Map<LiveCity, { at: number; trucks: Promise<Truck[]> }>();

  constructor(kept: Kept, send: Send) {
    this.kept = kept;
    this.send = send;
  }

  now = (): number => this.kept.now();

  /** All that reported a position, also long ago. A Tell when the city's service doesn't answer. */
  trucks(city: LiveCity): Promise<Truck[]> {
    const had = this.recent.get(city);
    if (had && this.now() - had.at < FRESH_MS) return had.trucks;
    const trucks = this.ask(city);
    this.recent.set(city, { at: this.now(), trucks });
    // The next question is told why, and until when
    trucks.catch(() => this.recent.delete(city));
    return trucks;
  }

  private async ask(city: LiveCity): Promise<Truck[]> {
    const away = `live ${city} away`;
    const until = this.kept.get<{ until: number; why: string }>(away);
    if (until) throw new Tell(until.why);
    const no = (why: string, ms: number): Tell => {
      const said = `No live positions: ${CITIES[city].name}'s service ${why}.${city === "taichung" ? FROM_ABROAD : ""} It's asked again after ${sayMoment(this.now() + ms).slice(-5)}.`;
      this.kept.put(away, { until: this.now() + ms, why: said }, ms);
      return new Tell(said);
    };
    const count = () => this.kept.allow({ what: `live ${city}`, most: PER_HOUR, ms: 60 * MINUTE });
    const allowed = count();
    if (!allowed.ok) throw new Tell(`No live positions: this program asks for them ${PER_HOUR} times an hour at most.`);
    let answer: Answer;
    try {
      answer = await this.send(URLS[city], { ...LIMITS, again: () => count().ok });
    } catch (err) {
      if (err instanceof NoAnswer) throw no("didn't answer", AWAY_MS);
      throw err;
    }
    const pause = pauseOf(answer, this.now());
    if (pause !== undefined) throw no("turned this program's request away", pause);
    try {
      if (answer.status !== 200) throw new Error();
      return trucksIn(city, answer.body);
    } catch {
      // Its firewall answers 200 with a page that says no
      throw no("answered with something else", AWAY_MS);
    }
  }
}

/** Further than this from all its stops, a truck isn't on its round */
const ON_ROUTE = 250;
/** Stops this close to the nearest one can be the same spot, passed twice */
const SAME_SPOT = 30;

/** The stop of the day's round that a truck is at. When it passes one spot twice, the time in the plan decides. */
export function stopAt(truck: Truck, round: Stop[], minutes: number): { stop: Stop; metres: number } | undefined {
  const far = round.map((stop) => ({ stop, metres: metres(truck, stop) })).filter((f) => f.metres <= ON_ROUTE);
  const nearest = Math.min(...far.map((f) => f.metres));
  return far.filter((f) => f.metres <= nearest + SAME_SPOT).sort((a, b) => Math.abs(a.stop.at - minutes) - Math.abs(b.stop.at - minutes))[0];
}
