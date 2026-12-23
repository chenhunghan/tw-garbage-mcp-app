/**
 * How stops are told. Names from the data are always in quotes. What the data
 * says is told as the plan, and what it leaves open is told as open.
 */
import { CITIES, type CityId } from "./cities.ts";
import { type File, HOST } from "./data/files.ts";
import { isLive, type Truck } from "./live.ts";
import { type Kind, KINDS, type Stop } from "./stops/read.ts";
import { daysFor, kindsOn, nameDisagrees, nextOf, whichNight } from "./stops/schedule.ts";
import { clock, DAY_MINUTES, inTaiwan, sayDay, sayDays, sayMoment, weekday } from "./when.ts";

export const quote = (text: string): string => `"${text}"`;
export const and = (all: readonly string[]): string => (all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`);
export const header = (now: number): string => `Now it's ${sayMoment(now)} in Taiwan.`;

export function sayMetres(metres: number): string {
  if (metres >= 1000) return `about ${(metres / 1000).toFixed(1)} km`;
  return `about ${Math.max(10, Math.round(metres / 10) * 10)} m`;
}
export const sayAge = (ms: number): string => {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  return minutes < 1 ? "less than a minute ago" : `${minutes} min ago`;
};

/** "19:05", "16:30-16:40", or "00:11 after midnight" */
export const sayTime = ({ at, until }: Stop): string => `${clock(at)}${until === undefined ? "" : `-${clock(until)}`}${at >= DAY_MINUTES ? " after midnight" : ""}`;

/** "garbage and food scraps Mon Tue Thu Fri Sat, recycling Mon Thu" */
function sayKinds(stop: Stop, kinds: readonly Kind[]): string {
  const same = new Map<number, Kind[]>();
  for (const k of kinds) {
    const days = daysFor(stop, [k]);
    if (days) same.set(days, [...(same.get(days) ?? []), k]);
  }
  const night = stop.at >= DAY_MINUTES ? "the night after " : "";
  return same.size ? [...same].map(([days, taken]) => `${and(taken)} ${night}${sayDays(days)}`).join(", ") : "the data gives no days";
}

function sayNext(stop: Stop, moment: number, kinds: readonly Kind[]): string {
  if (stop.odd) return `The time ${clock(stop.at)} doesn't fit the rest of its route, so it's a gap or a slip in the data. The real time isn't known.`;
  if (nameDisagrees(stop)) return "Its name has days or exceptions of its own: go by those, not by the days here. No next date is worked out.";
  if (whichNight(stop)) return "That's in the night, and the data doesn't say if it's the night before or after the day it names. No next date is worked out.";
  const next = nextOf(stop, moment, kinds);
  if (!next) return "";
  const { day, minutes } = inTaiwan(moment);
  // What it takes that day, when that isn't the same every day
  const taken = new Set(kinds.map((k) => daysFor(stop, [k])).filter(Boolean)).size > 1 ? ` (${and(next.kinds)})` : "";
  if (next.inMinutes <= 0) return `Next: the plan has it there now${stop.until === undefined ? "" : `, until ${clock(stop.until)}`}${taken}.`;
  const tonight = stop.at >= DAY_MINUTES && next.day === day + 1;
  const passed = next.day === day || tonight ? "" : kindsOn(stop, weekday(day), kinds).length && stop.at < minutes ? "Today's time has passed. " : "Not today. ";
  const when = tonight ? `tonight after midnight, ${sayDay(next.day)},` : next.day === day ? "today" : next.day === day + 1 ? `tomorrow, ${sayDay(next.day)},` : sayDay(next.day);
  return `${passed}Next: ${when} ${clock(next.at)}${next.inMinutes < 120 ? `, in ${next.inMinutes} min` : ""}${taken}.`;
}

/** One visit of a truck */
export const visit = (stop: Stop, moment: number, kinds: readonly Kind[] = KINDS): string => `${sayTime(stop)}, route ${quote(stop.route)}: ${sayKinds(stop, kinds)}. ${sayNext(stop, moment, kinds)}`.trim();

export const sayTruck = (truck: Truck, moment: number): string => `${quote(truck.plate)} reported ${sayAge(moment - truck.at)}${truck.near ? ` near ${quote(truck.near)}` : ` at ${truck.lat.toFixed(5)}, ${truck.lng.toFixed(5)}`}`;

export const PLAN = "These times are the plan, not where the truck is. Holidays and typhoons change them, and the city announces that.";

/** What an answer about a city's stops ends with: where it's from, how old it is, and what it can't tell. */
export function about(city: CityId, file: File<unknown>, { live = false } = {}): string {
  const { name, notes } = CITIES[city];
  const day = (at: number) => sayMoment(at).slice(0, -6);
  const source = `Data: ${name}'s open data through ${HOST}, compared with the city's on ${day(file.checked)}${file.changed === undefined ? "" : `, last changed ${day(file.changed)}`}.${file.old ? ` It may be out of date. ${file.old}` : ""}`;
  return [...notes, source, ...(live && !isLive(city) ? [`There are no live positions for ${name}, only for ${CITIES["new-taipei"].name} and ${CITIES.taichung.name}.`] : [])].join(" ");
}
