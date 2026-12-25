/**
 * Where people in Taipei can bring their waste themselves, and the bins on its
 * streets. The opening hours are only a sentence in the city's data. Reading
 * them is adapted from taiwan-garbage-truck-map (see THIRD_PARTY.md): what isn't
 * understood is shown as it is, never guessed.
 */
import type { Kind as FileKind } from "./data/files.ts";
import { type Kind, KINDS, rowsOf, Unreadable } from "./stops/read.ts";
import { tidy } from "./stops/text.ts";
import { clock, sayDays, weekday } from "./when.ts";

/** Open on these weekdays (as bits, Monday is 1) from the first minute to the second */
export interface Rule {
  days: number;
  hours: [number, number][];
}
export interface Site {
  district: string;
  name: string;
  address: string;
  phone: string;
  lat: number;
  lng: number;
  /** Only food scraps, on the two days without trucks */
  foodOnly: boolean;
  accepts: Kind[];
  /** Undefined when the sentence isn't understood */
  open?: Rule[];
  /** The sentence itself: it has the exceptions, such as typhoons */
  note: string;
}
export interface Bin {
  district: string;
  address: string;
  lat: number;
  lng: number;
  /** At a place such as a station, with several bins */
  venue: boolean;
  note: string;
}

const EVERY_DAY = 127;
const WEEK = "一二三四五六日";
const dayBit = (c: string): number => (c === "天" ? 64 : WEEK.includes(c) ? 1 << WEEK.indexOf(c) : 0);
const bits = (text: string): number => [...text].reduce((days, c) => days | dayBit(c), 0);

/** The many ways to write a colon, a dash and a weekday, as one */
const same = (text: string): string =>
  text
    .replace(/[０-９：（）]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[∼～〜－—–-]/g, "~")
    .replace(/週|星期|禮拜/g, "周")
    .replace(/\s/g, "");

/** Undefined when it has times that aren't read: over midnight, or without an end. */
function hoursIn(clause: string): [number, number][] | undefined {
  const found = [...clause.matchAll(/(\d{1,2}):(\d{2})~(\d{1,2}):(\d{2})/g)].map((m): [number, number] => [Number(m[1]) * 60 + Number(m[2]), Number(m[3]) * 60 + Number(m[4])]);
  const times = clause.match(/\d{1,2}:\d{2}|\d[點時](?!段)/g) ?? [];
  return times.length === found.length * 2 && found.every(([from, to]) => to > from && to <= 1440) ? found : undefined;
}

const DAYS = /周([一二三四五六日天])(?:至|到|~)周?([一二三四五六日天])|周([一二三四五六日天](?:、周?[一二三四五六日天])*)/;
/** What's left when the days were read: more days, or days by another name. National holidays are among the exceptions that the note has */
const MORE_DAYS = /#[、及和與~至到]*[一二三四五六日天](?!般)|周[一二三四五六日天]|平日|(?<!國定)假日|周末|周休|工作日|上班日|周\d|六日|[一二三四五六][、及和與~至到][一二三四五六日天]/;
/** "周一、二、四", "周三、周日", "周一至周六", "周六至周一". Zero when it names none, undefined when it says more than this reads. */
function daysIn(clause: string): number | undefined {
  const [said = "", from, to, list = ""] = DAYS.exec(clause) ?? [];
  if (MORE_DAYS.test(said ? clause.replace(said, "#") : clause)) return undefined;
  if (!from || !to) return bits(list);
  const [first, last] = [from, to].map((c) => WEEK.indexOf(c === "天" ? "日" : c)) as [number, number];
  return Array.from({ length: ((last - first + 7) % 7) + 1 }, (_, i) => 1 << ((first + i) % 7)).reduce((a, b) => a | b, 0);
}
/** Days that are named because it's closed then */
const CLOSED = /除|休|停(?!車)|不開|未開/;

/** Undefined when it has no times, or something about its days or times that isn't understood. */
export function openingHours(note: string, usual = EVERY_DAY): Rule[] | undefined {
  let closed: number | undefined = 0;
  // 「(每周三、日、颱風天、停班日暫停開放)」: closed on these, whatever the rest says
  const text = same(note).replace(/\(每?(周[^)]*)暫停開放\)/, (_, inner: string) => ((closed = daysIn(inner)), ""));
  if (closed === undefined) return undefined;
  const rules: Rule[] = [];
  let named = 0;
  let everyDay = false;
  for (const clause of text.split(/[，,；;。]/)) {
    const hours = hoursIn(clause);
    const said = daysIn(clause);
    if (!hours || said === undefined || (said && (!hours.length || CLOSED.test(clause)))) return undefined;
    if (!hours.length) continue;
    // 「其餘開放時間」: on the other days
    const others = named && /其餘|其他時間/.test(clause);
    const days = (others ? EVERY_DAY & ~named : said || usual) & ~closed;
    everyDay ||= !others && !said;
    if (!days) return undefined;
    named |= days;
    const had = rules.find((r) => r.days === days);
    if (had) had.hours.push(...hours);
    else rules.push({ days, hours });
  }
  // Some say the same hours twice
  for (const rule of rules) rule.hours = rule.hours.sort((a, b) => a[0] - b[0]).filter((h, i, all) => String(h) !== String(all[i - 1]));
  // Hours without days beside hours with days: for every day, or only for those?
  return rules.length && !(everyDay && rules.length > 1) ? rules : undefined;
}

/** Everything, unless it says 「僅收受…」. */
function acceptedIn(note: string): Kind[] {
  const only = /僅收受[^，,。]*/.exec(same(note))?.[0];
  if (!only) return [...KINDS];
  const found = KINDS.filter((k) => (k === "garbage" ? only.includes("一般垃圾") : k === "recycling" ? only.includes("資源回收") : only.includes("廚餘") && !/不[含收]廚餘/.test(only)));
  return found.length ? found : [...KINDS];
}

const text = (value: unknown): string => (typeof value === "string" ? tidy(value) : "");
const position = (r: Record<string, unknown>) => ({ lat: Number(r["緯度"]), lng: Number(r["經度"]) });
const inTaipei = ({ lat, lng }: { lat: number; lng: number }): boolean => lat > 24.9 && lat < 25.3 && lng > 121.4 && lng < 121.7;
const some = <T>(found: T[]): T[] => {
  if (!found.length) throw new Unreadable();
  return found;
};

const WEDNESDAY_AND_SUNDAY = 4 | 64;
export const SITES: FileKind<Site[]> = {
  name: "taipei-dropoff",
  dates: "taipei-dropoff",
  read: (json) =>
    some(
      rowsOf(json).flatMap((r) => {
        const foodOnly = r["kind"] === "foodscraps";
        const remark = text(r["備註"]);
        const hours = foodOnly ? text(r["時間"]) : remark;
        const open = openingHours(hours, foodOnly ? WEDNESDAY_AND_SUNDAY : EVERY_DAY);
        const site: Site = { district: text(r["行政區"]), name: text(r["分隊"]).replaceAll(" ", ""), address: text(r["地址"]), phone: text(r["電話"]), ...position(r), foodOnly, accepts: foodOnly ? ["food scraps"] : acceptedIn(remark), ...(open && { open }), note: foodOnly ? [hours, remark].filter(Boolean).join("，") : remark };
        return inTaipei(site) ? [site] : [];
      }),
    ),
};
export const BINS: FileKind<Bin[]> = {
  name: "taipei-street-bins",
  dates: "taipei-bins",
  read: (json) =>
    some(
      rowsOf(json).flatMap((r) => {
        const bin: Bin = { district: text(r["行政區"]), address: text(r["地址"]), ...position(r), venue: r["kind"] === "venue", note: text(r["備註"]) };
        return inTaipei(bin) ? [bin] : [];
      }),
    ),
};

const on = (rules: Rule[], n: number): [number, number][] => rules.filter((r) => r.days & (1 << n)).flatMap((r) => r.hours).sort((a, b) => a[0] - b[0]);

/** "open now until 21:00", "closed now, opens Thu 06:00". Undefined when the hours aren't understood. */
export function openNow(site: Site, { day, minutes }: { day: number; minutes: number }): { open: boolean; text: string } | undefined {
  if (!site.open) return undefined;
  const now = on(site.open, weekday(day)).find(([from, to]) => minutes >= from && minutes < to);
  if (now) return { open: true, text: `open now until ${now[1] === 1440 ? "24:00" : clock(now[1])}` };
  for (let ahead = 0; ahead <= 7; ahead++) {
    const next = on(site.open, weekday(day + ahead)).find(([from]) => ahead > 0 || from > minutes);
    if (next) return { open: false, text: `closed now, opens ${ahead === 0 ? "today" : ahead === 1 ? "tomorrow" : sayDays(1 << weekday(day + ahead))} ${clock(next[0])}` };
  }
  return undefined;
}
