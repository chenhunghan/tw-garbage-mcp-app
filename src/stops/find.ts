/**
 * Finds stops by the words of an address. People write their own address, but
 * stops are written as a lane, a crossing or a house nearby, with the district
 * beside it and no city. So the city and the district are taken off first, and
 * when the rest finds nothing it's made shorter step by step: the house number,
 * the alley, the lane. A search that was made shorter always says so.
 *
 * Adapted from the search of taiwan-garbage-truck-map (see THIRD_PARTY.md).
 */
import { CITIES, CITY_IDS, type CityId } from "../cities.ts";
import type { Stop } from "./read.ts";
import { joined, plain } from "./text.ts";

const CHINESE = /[\u4e00-\u9fff]/;

/** 台中市 and 台中. 新竹 and 嘉義 without 市 or 縣 are two each. Longest first, so that 新竹縣 isn't read as 新竹 */
const CITY_NAMES = new Map<string, CityId[]>([["馬祖", ["lienchiang"]]]);
for (const id of CITY_IDS) for (const name of [CITIES[id].name, CITIES[id].name.slice(0, -1)]) CITY_NAMES.set(name, [...(CITY_NAMES.get(name) ?? []), id]);
const LONGEST_FIRST = [...CITY_NAMES].sort((a, b) => b[0].length - a[0].length);

const DISTRICTS = new Map<string, CityId[]>();
for (const id of CITY_IDS) for (const name of CITIES[id].districts) DISTRICTS.set(name, [...(DISTRICTS.get(name) ?? []), id]);
const DISTRICT_NAMES = [...DISTRICTS.keys()].sort((a, b) => b.length - a.length);

export interface Asked {
  /** All of it, for a stop that's written the same way */
  text: string;
  district?: string;
  /** Where it can be: one city, several with a district of that name, or none known */
  cities: CityId[];
  /** What's left: all of these have to be in a stop's text */
  words: string[];
}

function takeCity(text: string): { rest: string; cities?: CityId[] } {
  for (const [name, cities] of LONGEST_FIRST) {
    if (!text.startsWith(name)) continue;
    const rest = text.slice(name.length);
    // 桃園區 and 彰化市 are districts, 台中路 is a road
    if (name.length === 2 && (/^[區鎮鄉路街]/.test(rest) || DISTRICTS.has(text.slice(0, 3)))) continue;
    return { rest: rest.trimStart(), cities };
  }
  return { rest: text };
}

function takeDistrict(text: string, city?: CityId): { rest: string; district?: string } {
  const names = city ? DISTRICT_NAMES.filter((name) => DISTRICTS.get(name)?.includes(city)) : DISTRICT_NAMES;
  const whole = names.find((name) => text.startsWith(name));
  if (whole) return { rest: text.slice(whole.length).replace(new RegExp(`^ ?(?:${whole})?`), "").trimStart(), district: whole };
  for (const name of names) {
    const short = name.slice(0, -1);
    if (short.length < 2 || !text.startsWith(short)) continue;
    const rest = text.slice(short.length);
    // 中山北路 is a road and 中山里 a village, not the district
    if (/^[東西南北]?[路街道大巷段里村]/.test(rest)) continue;
    return { rest: rest.replace(/^[區鎮鄉市]/, "").trimStart(), district: name };
  }
  return { rest: text };
}

/** `city` is what was said besides the place; a city in the place itself counts more. */
export function parse(place: string, city?: CityId): Asked {
  const text = plain(place);
  // A postal code in front: "108 台北市…"
  const named = takeCity(text.replace(/^\d{3,6} ?(?=[\u4e00-\u9fff])/, ""));
  // 新竹 alone is the city or the county, unless it was said which
  const where = named.cities?.length === 1 ? named.cities[0] : !named.cities || (city && named.cities.includes(city)) ? city : undefined;
  const { rest, district } = takeDistrict(named.rest, where);
  const words = rest
    // The ministry has one entry for all of 嘉義市, so its two districts aren't in the data
    .replace(where === "chiayi-city" ? /^[東西]區/ : /^$/, "")
    // "中山里5鄰中山路": the village and the road are two words, and no stop has a neighbourhood
    .replace(/([里村])\d+鄰/g, "$1 ")
    .replace(/^([\u4e00-\u9fff]{2,3}[里村])(?=[\u4e00-\u9fff\d]+[路街道巷])/, "$1 ")
    .split(/[,，、;；]+/)
    .flatMap((part) => (CHINESE.test(part) ? part.split(" ") : [part.trim()]))
    .filter(Boolean);
  return {
    text,
    ...(district && { district }),
    cities: where ? [where] : (named.cities ?? (district ? (DISTRICTS.get(district) ?? []) : [])),
    // A number alone, such as a postal code at the end, says nothing
    words: words.length > 1 ? words.filter((w) => !/^\d+$/.test(w)) : words,
  };
}

/** What a stop can be found by. Not its district: every stop in 中山區 would be found by 中山. */
export const searchable = (s: Stop): string => joined(`${s.village}${s.place}`);

export interface Found {
  /** Which ones, in the order of the list */
  at: number[];
  /** What was searched for instead, when what was asked found nothing */
  instead?: string;
}

const TAILS = [/\d+(之\d+)?[號号樓楼f]$/, /\d+(之\d+)?$/, /\d+弄$/, /\d+巷$/, /\d+段$/];

/** A word made shorter and shorter: parts of the address off its end, then one character after another, down to two. */
function shorter(word: string): string[] {
  const forms: string[] = [];
  let now = word;
  for (let tail; (tail = TAILS.find((t) => t.test(now))); ) {
    now = now.replace(tail, "");
    if (now) forms.push(now);
  }
  if (CHINESE.test(now)) for (let length = now.length - 1; length >= 2; length--) forms.push(now.slice(0, length));
  return forms;
}

/** Not only a number with its unit, such as 116號 or 30巷 */
const says = (word: string): boolean => (CHINESE.test(word) ? /[^\d之號号樓楼巷弄段f\s-]/.test(word) : word.length >= 3);

/** What to try, in this order, when all the words together find nothing */
function* attempts(words: string[], finds: (word: string) => boolean): Generator<string[]> {
  const useful = words.filter(finds);
  const base = useful.some(says) ? useful : words;
  const core = base.filter(says);
  for (const list of base === core || core.length === base.length ? [base] : [base, core]) {
    for (let drop = 0; drop < list.length; drop++) {
      const kept = list.slice(drop);
      yield kept;
      for (const form of shorter(kept.at(-1)!)) yield [...kept.slice(0, -1), form];
    }
  }
}

export function find(stops: readonly Stop[], texts: readonly string[], asked: Asked): Found {
  const all = texts.map((_, i) => i);
  const having = (pool: number[], words: string[]) => pool.filter((i) => words.every((w) => texts[i]!.includes(w)));

  const same = having(all, [asked.text]);
  if (same.length) return { at: same };
  const inside = asked.district ? all.filter((i) => plain(stops[i]!.district) === asked.district) : all;
  const exact = having(inside, asked.words);
  if (exact.length || !asked.words.length) return { at: exact };

  for (const pool of inside === all ? [all] : [inside, all]) {
    for (const words of attempts(asked.words, (w) => pool.some((i) => texts[i]!.includes(w)))) {
      if (!words.some(says)) continue;
      const at = having(pool, words);
      if (at.length) return { at, instead: [...(pool === inside && asked.district ? [asked.district] : []), ...words].join(" ") };
    }
  }
  return { at: [] };
}

/** How far a stop's number is from the one asked for on the same road. Infinity when either has none. */
export function numbersApart(asked: Asked): ((text: string) => number) | undefined {
  const m = asked.words.map((w) => /^(.*?(?:路|街|大道)(?:\d+段)?)(\d+)/.exec(w)).find(Boolean);
  const [, road, number] = m ?? [];
  if (!road) return undefined;
  return (text) => {
    const from = text.indexOf(road);
    const there = from < 0 ? undefined : /^\d+(?!段)/.exec(text.slice(from + road.length))?.[0];
    return there === undefined ? Infinity : Math.abs(Number(there) - Number(number));
  };
}

const RADIUS = 6_371_000;
const rad = (degrees: number): number => (degrees * Math.PI) / 180;
export interface Position {
  lat: number;
  lng: number;
}
export function metres(a: Position, b: Position): number {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * RADIUS * Math.asin(Math.sqrt(h));
}
