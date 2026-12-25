/**
 * Finds stops by the words of an address. People write their own address, but
 * stops are written as a lane, a crossing or a house nearby, with the district
 * beside it and no city. So the city and the district are taken off first, and
 * when the rest finds nothing it's made shorter step by step: the house number,
 * the alley, the lane. A search that was made shorter always says so, and so does
 * one that finds the words only as a part of a longer name.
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
  /** The short name in front of the first word: 板橋 of 板橋車站, which can be a name of its own */
  cut?: string;
  /** The cities are only a guess: 永安市場 doesn't have to be in 永安區 */
  guess?: true;
}

/** What makes 中山北路, 三民二路, 中山里 and 台中路 names of their own. 八里, 路竹 and 里港 are districts */
const GOES_ON = /^(?!八里|路竹|里港)(?:大[路街道]|[東西南北上下一二三四五六七八九十\d]*[路街道巷段里村])/;
/** An address and not only a name. 新村 is the end of a name, such as 成功新村 */
const ADDRESS = /[路街巷段里]|大道|(?<!新)村/;
const JOINED = /^[\u4e00-\u9fff\d]/;
/** 鼓山一路, and what it can be named after */
const NUMBERED = /^([\u4e00-\u9fff]{2,3}?)[一二三四五六七八九十\d]+[路街]/;

function takeCity(text: string): Pick<Asked, "cut"> & { rest: string; cities?: CityId[] } {
  for (const [name, cities] of LONGEST_FIRST) {
    if (!text.startsWith(name)) continue;
    const rest = text.slice(name.length);
    const short = name.length === 2;
    // 桃園區 and 彰化市 are districts, 台中路 is a road
    if (short && (/^[區鎮鄉]/.test(rest) || GOES_ON.test(rest) || DISTRICTS.has(text.slice(0, 3)))) continue;
    return { rest: rest.trimStart(), cities, ...(short && JOINED.test(rest) && { cut: name }) };
  }
  return { rest: text };
}

function takeDistrict(text: string, city?: CityId): Pick<Asked, "district" | "cut"> & { rest: string; cities?: CityId[] } {
  const names = city ? DISTRICT_NAMES.filter((name) => DISTRICTS.get(name)?.includes(city)) : DISTRICT_NAMES;
  const whole = names.find((name) => text.startsWith(name));
  if (whole) return { rest: text.slice(whole.length).replace(new RegExp(`^ ?(?:${whole})?`), "").trimStart(), district: whole, cities: DISTRICTS.get(whole)! };
  const district = names.find((name) => name.length > 2 && text.startsWith(name.slice(0, -1)) && !GOES_ON.test(text.slice(name.length - 1)));
  if (!district) return { rest: text };
  const short = district.slice(0, -1);
  // 仁愛 is 仁愛區 and 仁愛鄉
  const cities = names.filter((name) => name.slice(0, -1) === short).flatMap((name) => DISTRICTS.get(name)!);
  const after = text.slice(short.length);
  // 板橋市 was a city once, but 永安市場 isn't in 永安市
  const rest = after.replace(/^(?:[區鎮鄉]|市(?![場區民府政立]))/, "");
  return { rest: rest.trimStart(), district, cities, ...(rest === after && JOINED.test(rest) && { cut: short }) };
}

/** `city` is what was said besides the place; a city in the place itself counts more. */
export function parse(place: string, city?: CityId): Asked {
  const text = plain(place);
  // A postal code in front: "108 台北市…"
  const written = text.replace(/^\d{3,6} ?(?=[\u4e00-\u9fff])/, "");
  const named = takeCity(written);
  // 新竹 alone is the city or the county, unless it was said which
  const where = named.cities?.length === 1 ? named.cities[0] : !named.cities || (city && named.cities.includes(city)) ? city : undefined;
  const { rest, cut: short, ...taken } = takeDistrict(named.rest, where);
  // 鼓山一路 is in 鼓山區, but 和平一路 isn't in 和平區
  const after = !where && !named.cities && !taken.district && takeDistrict(NUMBERED.exec(written)?.[1] ?? "");
  const namesake = after && after.district && !after.rest ? after : undefined;
  const { district, cities } = namesake ?? taken;
  const cut = district ? short : named.cut;
  // The 站 of 板橋站, the 101 of 台北101 and the 場 of 台中市場 say nothing without the rest
  const little = /^[\u4e00-\u9fff]$/.test(rest) || (!!cut && /^\d+$/.test(rest));
  const words = (!little ? rest : district ? named.rest : written)
    // The ministry has one entry for all of 嘉義市, so its two districts aren't in the data
    .replace(where === "chiayi-city" ? /^[東西]區/ : /^$/, "")
    // "中山里5鄰中山路": the village and the road are two words, and no stop has a neighbourhood
    .replace(/([里村])\d+鄰/g, "$1 ")
    .replace(/^([\u4e00-\u9fff]{2,3}[里村])(?=[\u4e00-\u9fff\d]+[路街道巷])/, "$1 ")
    .split(/[,，、;；]+/)
    .flatMap((part) => (CHINESE.test(part) ? part.split(" ") : [part.trim()]))
    // A number alone, such as a postal code at the end, says nothing
    .filter((w) => w && !/^\d+$/.test(w));
  const guess = !!namesake || (!where && !named.cities && !!cut && !ADDRESS.test(rest));
  return { text, ...(district && { district }), cities: where ? [where] : (named.cities ?? cities ?? []), words, ...(cut && !little && { cut }), ...(guess && { guess }) };
}

/** What a stop can be found by. Not its district: every stop in 中山區 would be found by 中山. */
export const searchable = (s: Stop): string => joined(`${s.village}${s.place}`);

export interface Found {
  /** Which ones, in the order of the list */
  at: number[];
  /** What was searched for instead, when what was asked found nothing */
  instead?: string;
  /** Those of them that can be another place, while the others are the one that was asked for */
  maybe?: Set<number>;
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

/** Where a word is in a text. 12號 isn't in 112號 or 5之12號, and 範例路1 not in 範例路100號, 範例路1段 or 範例路1之2號. */
function places(text: string, word: string): number[] {
  const all: number[] = [];
  for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + 1)) {
    const inside = (/^\d/.test(word) && /\d[之-]?$/.test(text.slice(0, at))) || (/\d$/.test(word) && /^[\d段巷弄之-]/.test(text.slice(at + word.length)));
    if (!inside) all.push(at);
  }
  return all;
}

/** A road's name, with or without more after it */
const ROAD = /^[\u4e00-\u9fff]+?[路街道巷]/;
/** What can be right before a name in a stop's text. Another character belongs to the name: 民生路 in 新民生路 */
const BEFORE = /(?:^|[^\u4e00-\u9fff]|[里村鄰路街道巷弄段號口區鄉鎮市縣旁前後側邊面角與及和跟近臨靠至到往轉立運])$/;

/** Whether the word is a name of its own there, for a road and for what was taken off a longer name. The district may be said again before it. */
function isOwn(stop: Stop, text: string, word: string, asked: Asked): boolean {
  if (!ROAD.test(word) && !(asked.cut && (word === asked.cut + asked.words[0]! || asked.words[0]!.startsWith(word)))) return true;
  return places(text, word).some((at) => {
    const before = text.slice(0, at);
    return BEFORE.test(before) || before === joined(stop.village) || (stop.district.length > 2 && before.endsWith(plain(stop.district).slice(0, -1)));
  });
}
/** Whether a number of its own belongs to the word before it: not in 東港村-樣品路12號 when 東港村 12號 was asked for */
const follows = (text: string, words: string[]): boolean =>
  words.every((word, n) => {
    const before = words[n - 1];
    if (!before || says(word)) return true;
    const from = text.indexOf(before) + before.length;
    return places(text, word).some((at) => at >= from && !/[路街道巷弄段]/.test(text.slice(from, at)));
  });

export function find(stops: readonly Stop[], texts: readonly string[], asked: Asked): Found {
  const all = texts.map((_, i) => i);
  const having = (pool: number[], words: string[]) => pool.filter((i) => words.every((w) => places(texts[i]!, w).length));
  const own = (words: string[]) => (i: number) => words.every((w) => isOwn(stops[i]!, texts[i]!, w, asked));
  const told = (at: number[], right: (i: number) => boolean, instead?: string): Found => {
    const maybe = at.filter((i) => !right(i));
    return { at, ...(instead !== undefined && { instead }), ...(maybe.length && maybe.length < at.length && { maybe: new Set(maybe) }) };
  };

  const inside = asked.district ? all.filter((i) => plain(stops[i]!.district) === asked.district) : all;
  const [first = "", ...others] = asked.words;
  // 市場 in 永安區 isn't 永安市場 when nobody said that it's there
  const enough = !(asked.guess && asked.cut);
  for (const { pool, words } of [{ pool: all, words: [asked.text] }, ...(asked.cut ? [{ pool: all, words: [asked.cut + first, ...others] }] : []), ...(enough ? [{ pool: inside, words: asked.words }] : [])]) {
    const at = having(pool, words);
    const right = (i: number) => own(words)(i) && follows(texts[i]!, words);
    if (at.some(right)) return told(at, right);
  }

  const road = asked.words.some((w) => ROAD.test(w));
  for (const pool of inside === all ? [all] : [inside, all]) {
    // Only as a part of longer names. Good enough when nothing shorter with the road's name is there
    let part: Found | undefined;
    for (const words of attempts(asked.words, (w) => pool.some((i) => places(texts[i]!, w).length))) {
      if (!words.some(says)) continue;
      if (part && road && !words.some((w) => ROAD.test(w))) break;
      const at = having(pool, words);
      if (!at.length) continue;
      const found = told(at, own(words), [...(pool === inside && asked.district ? [asked.district] : []), ...words].join(" "));
      if (at.some(own(words))) return found;
      part = found;
    }
    if (part) return part;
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
