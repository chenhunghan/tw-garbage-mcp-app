/** What each tool says. The places people ask about stay here: nothing is written down, and no request has one in it. */
import { CITIES, citiesAt, type CityId } from "./cities.ts";
import type { File, Files, Kind as FileKind } from "./data/files.ts";
import { BINS, openNow, SITES } from "./dropoff.ts";
import { isLive, keyOf, type Live, type LiveCity, MOST_AGE_MS, stopAt, type Truck } from "./live.ts";
import { about, and, header, PLAN, quote, sayMetres, sayTime, sayTruck, visit } from "./report.ts";
import { type Asked, find, type Found, metres, numbersApart, parse, type Position, searchable } from "./stops/find.ts";
import { type Kind, KINDS, readStops, type Stop } from "./stops/read.ts";
import { kindsOn } from "./stops/schedule.ts";
import { isDistrict, plain } from "./stops/text.ts";
import { Tell } from "./tell.ts";
import { clock, DAY_MINUTES, inTaiwan, pastMidnight, sayDay, sayMoment, weekday, weekdayName } from "./when.ts";

export interface Where {
  place?: string;
  city?: CityId;
  latitude?: number;
  longitude?: number;
}
export const DAYS = ["today", "tomorrow", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
/** A truck's position says something about a stop when the plan has it there around now */
const SOON = 90;
/** When nothing is within the distance asked for, the nearest place is told if it's this close */
const NEAREST = 3000;
const MOST_STOPS = 150;
const MOST_TRUCKS = 40;

interface CityStops {
  stops: Stop[];
  texts: string[];
}
const stopsOf = (city: CityId): FileKind<CityStops> => ({
  name: CITIES[city].file,
  dates: city,
  read(json) {
    const stops = readStops(CITIES[city].shape, json);
    return { stops, texts: stops.map(searchable) };
  },
});

/** One place, with all the trucks that come to it */
interface Spot {
  city: CityId;
  stops: Stop[];
  metres?: number;
  /** Its name only has what was asked for as a part */
  maybe?: boolean;
}

const names = (cities: readonly CityId[]): string => and(cities.map((c) => CITIES[c].name));
const count = (n: number, one: string): string => `${n} ${one}${n === 1 ? "" : "s"}`;

export class Answers {
  private files: Files;
  private live: Live;
  constructor(files: Files, live: Live) {
    this.files = files;
    this.live = live;
  }
  private now = (): number => this.live.now();

  async near({ limit = 5, radius = 300, what, ...where }: Where & { limit?: number; radius?: number; what?: Kind }): Promise<string> {
    const kinds = what ? [what] : KINDS;
    const { spots, files, first, more } = where.latitude !== undefined || where.longitude !== undefined ? await this.around(where, radius, kinds) : await this.named(where, kinds);
    const now = this.now();
    if (!spots.length) return [header(now), first].join("\n\n");
    const shown = spots.slice(0, limit);
    const trucks = await this.trucksFor(shown, files, kinds, now);
    const titles = shown.map(({ city, stops, metres: far, maybe }) => {
      const [{ place, district, village }] = stops as [Stop];
      return `${quote(place)}, ${CITIES[city].name} ${quote([district, village].filter(Boolean).join(" "))}${far === undefined ? "" : `, ${sayMetres(far)} away`}${maybe ? ", maybe another place with a similar name" : ""}`;
    });
    const blocks = shown.map(({ stops }, i) => {
      const [{ lat, lng }] = stops as [Stop];
      // Two places can have one name, also in one village
      const where = titles.filter((t) => t === titles[i]).length > 1 && !Number.isNaN(lat) ? `, at ${lat.toFixed(5)}, ${lng.toFixed(5)}` : "";
      return [`${titles[i]}${where}`, ...stops.flatMap((s) => [`- ${visit(s, now, kinds)}`, ...(trucks.lines.get(s) ?? [])])].join("\n");
    });
    const rest = spots.length > limit ? `${count(spots.length - limit, "more place")} not shown. ${more}` : "";
    const cities = [...new Set(shown.map((s) => s.city))];
    return [header(now), first, ...blocks, rest, trucks.note, PLAN, ...cities.map((c) => about(c, files.get(c)!, { live: true }))].filter(Boolean).join("\n\n");
  }

  /** The places that the words find */
  private async named({ place = "", city }: Where, kinds: readonly Kind[]) {
    const asked = parse(place, city);
    const [only, ...others] = asked.cities;
    const like = asked.guess ? ` ${quote(asked.district!.slice(0, -1))} is a district in ${names(asked.cities)}, but this can be a place somewhere else.` : "";
    const where = new Tell(asked.text ? `Which city or county is ${quote(place.slice(0, 60))} in?${like} Say it with \`city\`, or write it in front of the place.` : "Give a place, or latitude and longitude.");
    if (!only || (asked.guess && others.length)) throw where;
    if (others.length) throw new Tell(`That can be in ${names(asked.cities)}. Which one is meant? Say it with \`city\`.`);
    if (!asked.words.length) throw new Tell(`That's all of ${quote(asked.district ?? CITIES[only].name)}. Give a road, a lane or a village (里) too.`);
    const file = await this.files.get(stopsOf(only));
    const files = new Map([[only, file]]);
    const { stops, texts } = file.value;
    const found: Found = this.has(asked, stops) ? find(stops, texts, asked) : { at: [] };
    if (asked.guess && (found.instead !== undefined || !found.at.length)) throw where;
    const right = found.at.filter((i) => kinds.some((k) => stops[i]!.days[KINDS.indexOf(k)]));
    if (!found.at.length || !right.length) return { spots: [], files, first: `${this.nothing(only, asked, stops)}${found.at.length ? ` The stops there have no days for ${and(kinds)}.` : ""}\n\n${about(only, file)}`, more: "" };

    const apart = numbersApart(asked);
    const maybe = (i: number): boolean => !!found.maybe?.has(i);
    const order = (i: number): number => (maybe(i) && !found.instead ? Infinity : (apart?.(texts[i]!) ?? 0));
    // Infinity minus itself is no number
    right.sort((a, b) => (order(a) === order(b) ? Number(maybe(a)) - Number(maybe(b)) || stops[a]!.at - stops[b]!.at : order(a) - order(b)));
    const nearest = apart && right.some((i) => Number.isFinite(order(i)));
    const spots = together(right.map((i) => ({ city: only, stop: stops[i]!, maybe: maybe(i) })));
    const first = [asked.guess && `No city was said, so this is ${quote(place.slice(0, 60))} in ${quote(asked.district!)}, ${CITIES[only].name}. If another is meant, say the city with \`city\`.`, found.instead && `Nothing in the data is written like ${quote(place.slice(0, 60))}. These were found with ${quote(found.instead)}, so check that it's the right place.`, nearest && found.instead && "The nearest house numbers come first."].filter(Boolean).join(" ");
    return { spots, files, first, more: "Add a house number or a lane to see fewer, or ask for more places." };
  }

  /** Whether the data has any stop in the district. If not, a road of that name elsewhere is no answer */
  private has = (asked: Asked, stops: Stop[]): boolean => !asked.district || stops.some((s) => plain(s.district) === asked.district);

  private nothing(city: CityId, asked: Asked, stops: Stop[]): string {
    if (!this.has(asked, stops)) return `The data has no stops at all in ${quote(asked.district!)}, ${CITIES[city].name}. That doesn't mean that no truck comes there: the city's cleaning team knows.`;
    return `No stop was found in ${CITIES[city].name} for ${quote([asked.district, ...asked.words].filter(Boolean).join(" ").slice(0, 80))}. Try only the road, in Chinese as on the street sign, or the village (里). Coordinates work too.`;
  }

  /** The places around a position */
  private async around({ city, latitude: lat, longitude: lng }: Where, radius: number, kinds: readonly Kind[]) {
    if (lat === undefined || lng === undefined) throw new Tell("A position needs both latitude and longitude.");
    const here = { lat, lng };
    // Not from the words: 中山區 is in two cities, and 永安市場 isn't in 永安區
    const cities = city ? [city] : citiesAt(lat, lng, NEAREST);
    if (!cities.length) throw new Tell(`${lat}, ${lng} isn't near any stop in Taiwan. Check that latitude and longitude aren't the wrong way round.`);
    const files = new Map<CityId, File<CityStops>>();
    const all: { city: CityId; stop: Stop; metres: number }[] = [];
    const missing: string[] = [];
    // One after the other: each is read, and only what's close is held on to
    for (const c of cities) {
      let file: File<CityStops>;
      try {
        file = await this.files.get(stopsOf(c));
      } catch (err) {
        if (!(err instanceof Tell) || cities.length === 1) throw err;
        missing.push(`${CITIES[c].name} is missing here: ${err.message}`);
        continue;
      }
      files.set(c, file);
      for (const stop of file.value.stops) {
        const far = metres(here, stop);
        if (far <= Math.max(radius, NEAREST) && kinds.some((k) => stop.days[KINDS.indexOf(k)])) all.push({ city: c, stop, metres: far });
      }
    }
    all.sort((a, b) => a.metres - b.metres);
    const inside = all.filter((s) => s.metres <= radius);
    const spots = together(inside.length ? inside : all);
    const none = files.size ? `The data has no stop within ${NEAREST / 1000} km of there (${names([...files.keys()])}).` : "";
    const first = inside.length ? "" : spots.length ? `No stop is within ${radius} m. This is the nearest.` : none;
    return { spots: inside.length ? spots : spots.slice(0, 1), files, first: [first, ...missing].filter(Boolean).join(" "), more: "Ask for more places, or a smaller radius." };
  }

  /** The live trucks of the routes that are due around now. Nothing is asked when none is. */
  private async trucksFor(spots: Spot[], files: Map<CityId, File<CityStops>>, kinds: readonly Kind[], now: number) {
    const lines = new Map<Stop, string[]>();
    const { minutes, day } = inTaiwan(now);
    const due = spots.flatMap(({ city, stops }) => (isLive(city) ? stops.filter((s) => Math.abs(s.at - minutes) <= SOON && kindsOn(s, weekday(day), kinds).length).map((stop) => ({ city, stop })) : []));
    let note = "";
    for (const city of new Set(due.map((d) => d.city))) {
      let trucks: Truck[];
      try {
        trucks = await this.live.trucks(city);
      } catch (err) {
        if (!(err instanceof Tell)) throw err;
        note = err.message;
        continue;
      }
      for (const { stop } of due.filter((d) => d.city === city)) {
        const truck = trucks.find((t) => t.key === keyOf(city, stop.route) && now - t.at <= MOST_AGE_MS);
        const round = truck && this.round(files.get(city)!.value.stops, stop.route, day);
        lines.set(stop, [truck ? `  Live: ${sayTruck(truck, now)}${Number.isNaN(stop.lat) ? "" : `, ${sayMetres(metres(truck, stop))} from this stop in a straight line`}.${this.along(truck, round!, minutes)}` : "  Live: no truck on this route has reported in the last 10 minutes. That doesn't mean that it won't come."]);
      }
    }
    return { lines, note };
  }

  /** A route's stops on one day, in the order the truck comes */
  private round = (stops: Stop[], route: string, day: number): Stop[] => stops.filter((s) => s.route === route && !s.odd && kindsOn(s, weekday(day)).length).sort((a, b) => a.at - b.at || a.order - b.order);

  private along(truck: Truck, round: Stop[], minutes: number): string {
    const there = stopAt(truck, round, minutes);
    return there ? ` That's at or near its stop ${quote(there.stop.place)}, where the plan has it at ${clock(there.stop.at)}.` : "";
  }

  async route({ city, route, district, day: named = "today", after }: { city: CityId; route: string; district?: string; day?: (typeof DAYS)[number]; after?: string }): Promise<string> {
    const file = await this.files.get(stopsOf(city));
    const { stops } = file.value;
    const now = this.now();
    const today = inTaiwan(now);
    const n = DAYS.indexOf(named);
    const asked = n < 2 ? today.day + n : today.day + ((n - 2 - weekday(today.day) + 7) % 7);
    const wanted = plain(route);
    const inside = district ? stops.filter((s) => isDistrict(s.district, district)) : stops;
    const routes = [...new Set(inside.map((s) => s.route))];
    const exact = routes.filter((r) => plain(r) === wanted);
    const like = exact.length ? exact : routes.filter((r) => plain(r).includes(wanted));
    const [name] = like;
    if (!name) throw new Tell(`${CITIES[city].name} has no route like ${quote(route.slice(0, 60))}${district ? ` in ${quote(district)}` : ""} in the data. garbage_when tells the routes that come to a place.`);
    if (like.length > 1) throw new Tell(`${like.length} routes are like ${quote(route.slice(0, 60))}. Which one? ${like.slice(0, 30).map(quote).join(", ")}${like.length > 30 ? " and more" : ""}`);

    const called = stops.filter((s) => s.route === name);
    const own = called.filter((s) => !district || isDistrict(s.district, district));
    // Two districts with the same places in the order have a route each. One route through both stays whole
    const orders = new Set(own.map((s) => s.order).filter(Boolean));
    const other = called.filter((s) => !own.includes(s));
    const all = other.some((s) => orders.has(s.order)) ? own : called;
    const elsewhere = and([...new Set(other.map((s) => quote(s.district)))]);
    // Taipei numbers its rows and not the stops of a route
    const left = !other.length ? "" : all === own ? `The route of the same name in ${elsewhere} isn't here.` : city === "taipei" ? `Its stops in ${elsewhere} can be another route of the same name: the data doesn't say.` : "";
    const odd = all.filter((s) => s.odd);
    // After midnight last night's round can still be out
    const night = named === "today" && this.round(all, name, asked - 1).some((s) => (s.until ?? s.at) - DAY_MINUTES >= today.minutes) ? DAY_MINUTES : 0;
    const day = night ? asked - 1 : asked;
    const whole = this.round(all, name, day);
    const [hours, minutes] = (after ?? "00:00").split(":").map(Number) as [number, number];
    const from = after === undefined ? 0 : hours * 60 + minutes + (hours < 6 ? night : 0);
    const round = whole.filter((s) => s.at >= from);
    const shown = round.slice(0, MOST_STOPS);
    const title = `Route ${quote(name)}, ${CITIES[city].name} ${[...new Set(all.map((s) => quote(s.district)))].slice(0, 6).join(", ")}, ${night ? "last night's round, which is still out, " : named === "today" || named === "tomorrow" ? `${named}, ` : "on "}${sayDay(day)}: ${whole.length ? count(whole.length, "stop") : "no collection on that day"}${after !== undefined && whole.length ? `, ${round.length} of them from ${after} on` : ""}.${night && this.round(all, name, asked).length ? ` For the next one, ask with day "${weekdayName(weekday(asked))}".` : ""}`;
    // What most stops have is said once
    const kindsAt = (s: Stop) => and(kindsOn(s, weekday(day)));
    const usual = most(shown.map(kindsAt));
    const lines = shown.map((s) => `${sayTime(s)} ${quote(s.place)}${kindsAt(s) === usual ? "" : ` (${kindsAt(s)})`}`);
    const cut = round.length > shown.length ? `Cut off here. Ask again with after "${pastMidnight(shown.at(-1)!.at)}" for the ${round.length - shown.length} that follow.` : "";
    let live = "";
    if (named === "today" && isLive(city) && whole.length) {
      const trucks = await this.live.trucks(city).catch((err: unknown) => {
        if (err instanceof Tell) return err.message;
        throw err;
      });
      const truck = typeof trucks === "string" ? undefined : trucks.find((t) => t.key === keyOf(city, name) && now - t.at <= MOST_AGE_MS);
      live = typeof trucks === "string" ? trucks : truck ? `Live: ${sayTruck(truck, now)}.${this.along(truck, whole, today.minutes + night)}` : "Live: its truck hasn't reported in the last 10 minutes.";
    }
    const gaps = odd.length ? `Left out, because their time in the data can't be right: ${odd.map((s) => quote(s.place)).join(", ")}.` : "";
    return [header(now), [title, left].filter(Boolean).join(" "), live, usual && `Collected${lines.some((l) => l.endsWith(")")) ? ", where nothing else is said" : ""}: ${usual}.`, lines.join("\n"), cut, gaps, PLAN, about(city, file, { live: true })].filter(Boolean).join("\n\n");
  }

  async trucks({ city, district, route }: { city: LiveCity; district?: string; route?: string }): Promise<string> {
    const all = await this.live.trucks(city);
    const now = this.now();
    const { day, minutes } = inTaiwan(now);
    const fresh = all.filter((t) => now - t.at <= MOST_AGE_MS).sort((a, b) => b.at - a.at);
    const last = Math.max(...all.map((t) => t.at));
    if (!fresh.length) return `${header(now)} No truck in ${CITIES[city].name} has reported a position in the last 10 minutes.${all.length ? ` The newest report is from ${sayMoment(last)}.` : ""}`;
    const file = await this.files.get(stopsOf(city));
    // In Taichung a route is a number plate, and goes through several districts
    const routes = new Map<string, { route: string; districts: Set<string> }>();
    for (const { route: name, district: d } of file.value.stops) {
      const key = keyOf(city, name);
      const had = routes.get(key);
      if (had) had.districts.add(d);
      else routes.set(key, { route: name, districts: new Set([d]) });
    }
    // Whole names only: 北 is in the address of every truck in 新北市
    const inside = district ? CITIES[city].districts.map(plain).filter((d) => isDistrict(d, district) || plain(district).endsWith(d)) : [];
    const wanted = fresh.filter((t) => {
      const known = routes.get(t.key);
      return (!district || inside.some((d) => plain(t.near).includes(d)) || [...(known?.districts ?? [])].some((d) => isDistrict(d, district))) && (!route || plain(`${known?.route ?? ""} ${t.plate}`).includes(plain(route)));
    });
    const lines = wanted.slice(0, MOST_TRUCKS).map((t) => {
      const known = routes.get(t.key);
      return `- ${sayTruck(t, now)}, ${known ? `route ${quote(known.route)}, ${[...known.districts].map(quote).join(", ")}.${this.along(t, this.round(file.value.stops, known.route, day), minutes)}` : "on a route that isn't in the plan."}`;
    });
    const title = `${count(wanted.length, "truck")} in ${CITIES[city].name} reported a position in the last 10 minutes${district || route ? ` for ${and([district, route].filter((x): x is string => !!x).map(quote))}` : ""}${wanted.length > MOST_TRUCKS ? `. The ${MOST_TRUCKS} newest reports are shown: ask for a district or a route` : ""}.`;
    return [header(now), title, lines.join("\n"), "Times of stops are the plan. A truck that isn't here may only have no signal."].filter(Boolean).join("\n\n");
  }

  async dropoff({ what, limit = 5, openOnly, ...where }: Where & { what: "sites" | "bins"; limit?: number; openOnly?: boolean }): Promise<string> {
    const file = await this.files.get<{ district: string; lat: number; lng: number }[]>(what === "sites" ? SITES : BINS);
    const { from, district, said } = await this.from(where);
    const now = this.now();
    const clockNow = inTaiwan(now);
    let all = file.value.map((x) => ({ x, metres: from ? metres(from, x) : undefined })).filter(({ x }) => !district || plain(x.district) === district);
    if (from) all.sort((a, b) => a.metres! - b.metres!);
    const far = (m: number | undefined) => (m === undefined ? "" : `, ${sayMetres(m)} away`);
    let lines: string[];
    let unsure = "";
    if (what === "sites") {
      let sites = (all as { x: ReturnType<typeof SITES.read>[number]; metres: number | undefined }[]).map((s) => ({ ...s, state: openNow(s.x, clockNow) }));
      const unread = sites.filter((s) => !s.state).length;
      if (openOnly) sites = sites.filter((s) => s.state?.open);
      if (openOnly && unread) unsure = `${count(unread, "site")} there ${unread === 1 ? "has" : "have"} hours that aren't understood. Ask again without open_only to see the city's note.`;
      all = sites;
      lines = sites.slice(0, limit).map(({ x, metres: m, state }) => `- ${quote(x.name)}, ${quote(x.address)}${far(m)}: ${state?.text ?? (x.note ? "its hours aren't understood, see the note" : "the data doesn't say when it's open")}. Takes ${and(x.accepts)}${x.foodOnly ? ", on Wednesday and Sunday only" : ""}. ${x.note ? `The city's note: ${quote(x.note)}` : "The city has no note"}${x.phone ? `. Phone ${quote(x.phone)}` : ""}`);
    } else {
      lines = (all as { x: ReturnType<typeof BINS.read>[number]; metres: number | undefined }[]).slice(0, limit).map(({ x, metres: m }) => `- ${quote(x.address)}, ${quote(x.district)}${far(m)}${x.venue && x.note ? ` (${quote(x.note)})` : ""}`);
    }
    if (!lines.length) return `${header(now)} ${openOnly ? `None of Taipei's drop-off sites there is open now${unsure ? `, as far as their hours are understood. ${unsure}` : ". Ask again without open_only to see when they open."}` : `The data has none in ${quote(district ?? "")}.`}`;
    const title = what === "sites" ? "Places where people in Taipei can bring their waste themselves" : "Public bins in Taipei, for what people carry on the street (household waste in them is fined)";
    const day = (at: number) => sayMoment(at).slice(0, -6);
    return [header(now), `${title}${said}.`, lines.join("\n"), unsure, all.length > limit ? `${all.length - limit} more not shown.` : "", what === "sites" ? "Holidays and typhoons change the hours. The note has the exceptions." : "", `Data: Taipei's open data through garbage.yukai.dev, compared with the city's on ${day(file.checked)}.${file.old ? ` It may be out of date. ${file.old}` : ""} Only Taipei has this.`].filter(Boolean).join("\n\n");
  }

  /** Where distances in Taipei are measured from. The bins and sites have no places of their own to search by, but the truck stops do. */
  private async from({ place, latitude: lat, longitude: lng }: Where): Promise<{ from?: Position; district?: string; said: string }> {
    if (lat !== undefined && lng !== undefined) return { from: { lat, lng }, said: ", the nearest first" };
    if (lat !== undefined || lng !== undefined) throw new Tell("A position needs both latitude and longitude.");
    if (!place) throw new Tell("Give a place in Taipei, or latitude and longitude.");
    const asked = parse(place, "taipei");
    if (asked.cities[0] !== "taipei") throw new Tell(`${quote(place.slice(0, 60))} isn't in Taipei. Only Taipei has this data.`);
    if (!asked.words.length && asked.district) return { district: asked.district, said: ` in ${quote(asked.district)}` };
    if (!asked.words.length) throw new Tell("Give a road or a district in Taipei, or latitude and longitude.");
    const { value } = await this.files.get(stopsOf("taipei"));
    const apart = numbersApart(asked);
    const { at, instead, maybe } = find(value.stops, value.texts, asked);
    const order = (i: number): number => (maybe?.has(i) ? Infinity : (apart?.(value.texts[i]!) ?? 0));
    const found = at.filter((i) => !Number.isNaN(value.stops[i]!.lat)).sort((a, b) => (order(a) === order(b) ? 0 : order(a) - order(b)));
    const stop = value.stops[found[0] ?? -1];
    if (!stop) throw new Tell(`${quote(place.slice(0, 60))} wasn't found in Taipei. Give a road in Chinese, a district, or coordinates.`);
    return { from: stop, said: `, the nearest first. Distances are from the truck stop ${quote(stop.place)}, ${quote(stop.district)}${instead ? `. Nothing in the data is written like ${quote(place.slice(0, 60))}, so check that it's the right place` : maybe?.has(found[0]!) ? ", maybe another place with a similar name" : ""}` };
  }
}

/** What's said most often */
function most(all: string[]): string {
  const counts = new Map<string, number>();
  for (const one of all) counts.set(one, (counts.get(one) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}

/** Two stops of one name this close are one place. Further away it's another one: many villages have a 活動中心 */
const ONE_PLACE = 100;
const samePlace = (a: Stop, b: Stop): boolean => (Number.isNaN(a.lat) || Number.isNaN(b.lat) ? a.village === b.village : metres(a, b) <= ONE_PLACE);

/** The visits to one place side by side, the earliest first */
function together(all: { city: CityId; stop: Stop; metres?: number; maybe?: boolean }[]): Spot[] {
  const spots: Spot[] = [];
  const named = new Map<string, Spot[]>();
  for (const { stop, ...more } of all) {
    const key = `${more.city} ${stop.district} ${stop.place}`;
    const same = named.get(key) ?? [];
    const had = same.find((s) => s.stops.every((one) => samePlace(one, stop)));
    if (had) had.stops.push(stop);
    else {
      const spot = { ...more, stops: [stop] };
      spots.push(spot);
      named.set(key, [...same, spot]);
    }
  }
  for (const spot of spots) spot.stops.sort((a, b) => a.at - b.at);
  return spots;
}
