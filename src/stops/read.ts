/**
 * Reads a city's published rows into stops. Each city's file has its own shape.
 * Only what the city itself says is kept: some files carry a departure time that
 * was made up as "5 minutes later", and that's left out.
 */
import { tidy } from "./text.ts";

export type Shape = "taipei" | "new-taipei" | "taichung" | "kaohsiung" | "tainan" | "taoyuan" | "keelung" | "hsinchu" | "yilan" | "ministry";
export const KINDS = ["garbage", "recycling", "food scraps"] as const;
export type Kind = (typeof KINDS)[number];

/** Weekdays as bits: Monday is 1, Tuesday 2, Wednesday 4 … Sunday 64 */
export type Days = number;

export interface Stop {
  district: string;
  village: string;
  place: string;
  /** Its name in the data, with what's needed to tell it from others */
  route: string;
  /** Its place in the route, where the data gives it */
  order: number;
  /** Minutes after midnight of the day that the days mean. 1440 and more is after the midnight that follows */
  at: number;
  /** When the truck leaves, only where the city gives it */
  until?: number;
  lat: number;
  lng: number;
  /** For each of KINDS */
  days: [Days, Days, Days];
  /** The data's own time can't be right */
  odd?: true;
}

type Row = Record<string, unknown>;
const text = (value: unknown): string => (typeof value === "string" || typeof value === "number" ? tidy(String(value)) : "");

/** "1630" or "16:30". Past midnight the cities write "2410". */
export function minutesOf(value: unknown): number | undefined {
  const m = /^(\d{2}):?(\d{2})$/.exec(text(value));
  const [hours, minutes] = [Number(m?.[1]), Number(m?.[2])];
  return m && hours < 30 && minutes < 60 ? hours * 60 + minutes : undefined;
}

/** "12456": Monday is 1, Sunday 7 */
export const daysOf = (value: unknown): Days => [...text(value)].reduce((days, c) => (c >= "1" && c <= "7" ? days | (1 << (Number(c) - 1)) : days), 0);
/** Taipei and Kaohsiung: no collection on Wednesday and Sunday */
const CITYWIDE = daysOf("12456");

type Place = Pick<Stop, "district" | "village" | "place" | "route" | "order" | "days"> & { from: unknown; to?: unknown; lat?: unknown; lng?: unknown };

const days = (r: Row): Stop["days"] => [daysOf(r["garbageDays"]), daysOf(r["recyclingDays"]), daysOf(r["foodscrapsDays"])];
const place = (r: Row, route: string, order: unknown, from: unknown, to?: unknown): Place => ({ district: text(r["district"] ?? r["area"]), village: text(r["village"]), place: text(r["location"]), route, order: Number(order) || 0, days: days(r), from, ...(to !== undefined && { to }) });

const READ: Record<Shape, (row: Row) => Place> = {
  taipei: (r) => ({ district: text(r["行政區"]), village: text(r["里別"]), place: text(r["地點"]), route: `${text(r["路線"])} ${text(r["車次"])}`, order: Number(r["_id"]), days: [CITYWIDE, CITYWIDE, CITYWIDE], from: r["抵達時間"], to: r["離開時間"], lat: r["緯度"], lng: r["經度"] }),
  // The same name can be two routes in two districts, so the number belongs to it
  "new-taipei": (r) => ({ district: text(r["city"]), village: text(r["village"]), place: text(r["name"]), route: `${text(r["lineid"])} ${text(r["linename"])}`, order: Number(r["rank"]), days: days(r), from: r["time"] }),
  // The routes are number plates, and nothing but the time says what comes after what
  taichung: (r) => place(r, text(r["route"]), 0, r["arrivalTime"], r["departureTime"]),
  kaohsiung: (r) => ({ ...place(r, text(r["route"]), 0, r["arrivalTime"], r["departureTime"]), days: r["collectionType"] === "recycling" ? [0, CITYWIDE, 0] : [CITYWIDE, 0, 0] }),
  tainan: (r) => place(r, text(r["route"]), r["seq"], r["arrivalTime"]),
  taoyuan: (r) => place(r, text(r["route"]), r["seq"], r["arrivalTime"]),
  keelung: (r) => place(r, text(r["route"]), r["seq"], r["arrivalTime"], r["departureTime"]),
  hsinchu: (r) => place(r, text(r["route"]), r["seq"], r["arrivalTime"], r["departureTime"]),
  yilan: (r) => place(r, text(r["route"]), r["seq"], r["arrivalTime"]),
  ministry: (r) => place(r, text(r["route"]), r["seq"], r["arrivalTime"]),
};

/** Some places start with the city and the district, which are said beside them already. */
const withoutDistrict = (place: string, district: string): string => (district && new RegExp(`^(?:[\u4e00-\u9fff]{2,3}[縣市])?${district}(?=...)`, "u").exec(place) ? place.slice(place.indexOf(district) + district.length) : place);

/** The file isn't what this program knows */
export class Unreadable extends Error {}

/** All rows of a published file. Taipei's are inside the answer of its open data service. */
export function rowsOf(json: string): Row[] {
  let found: unknown;
  try {
    found = JSON.parse(json);
  } catch {
    throw new Unreadable();
  }
  const inside = (found as { result?: { results?: unknown } } | null)?.result?.results;
  const rows = Array.isArray(found) ? found : inside;
  if (!Array.isArray(rows)) throw new Unreadable();
  return rows.filter((r): r is Row => typeof r === "object" && r !== null);
}

/** The same texts come in thousands of rows: one copy of each is enough */
function once(): (text: string) => string {
  const known = new Map<string, string>();
  return (value) => {
    const had = known.get(value);
    if (had !== undefined) return had;
    known.set(value, value);
    return value;
  };
}

export function readStops(shape: Shape, json: string): Stop[] {
  const same = once();
  const stops: Stop[] = [];
  const rows = rowsOf(json);
  for (const row of rows) {
    const p = READ[shape](row);
    const at = minutesOf(p.from);
    if (!p.place || at === undefined) continue;
    const until = minutesOf(p.to);
    // A position that can't be read is no position, and never one in the sea at 0, 0
    const [lat, lng] = [Number(p.lat ?? row["latitude"]), Number(p.lng ?? row["longitude"])];
    const known = lat > 20 && lat < 27 && lng > 117 && lng < 123;
    stops.push({ district: same(p.district), village: same(p.village), place: withoutDistrict(p.place, p.district), route: same(p.route), order: p.order, at, ...(until !== undefined && until > at && { until }), lat: known ? lat : NaN, lng: known ? lng : NaN, days: p.days });
  }
  // Rows, but none that can be read: the file has changed
  if (stops.length < rows.length / 2 || !stops.length) throw new Unreadable();
  markOdd(stops);
  return stops;
}

const DAWN = 5 * 60;
/** Longer than this between two stops isn't one round */
const FAR = 5 * 60;
/** Minutes between two times of day, over midnight if that's shorter */
const between = (a: number, b: number): number => Math.min(Math.abs(a - b) % 1440, 1440 - (Math.abs(a - b) % 1440));

/** A time in the small hours, hours away from the stops before and after it, is an empty field (00:00) or a slip in the data. */
function markOdd(stops: Stop[]): void {
  for (const route of new Set(stops.filter((s) => s.at < DAWN && s.order).map((s) => s.route))) {
    const all = stops.filter((s) => s.route === route).sort((a, b) => a.order - b.order);
    all.forEach((stop, i) => {
      const beside = [all[i - 1], all[i + 1]].filter((s) => s !== undefined);
      if (stop.at < DAWN && beside.length && beside.every((s) => between(s.at, stop.at) > FAR)) stop.odd = true;
    });
  }
}
