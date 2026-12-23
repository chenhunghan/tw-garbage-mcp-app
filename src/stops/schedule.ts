/** When a truck comes to a stop next, as the plan says. */
import { DAY_MINUTES, inTaiwan, weekday } from "../when.ts";
import { type Days, type Kind, KINDS, type Stop } from "./read.ts";

/** What a stop collects on a weekday, of the kinds asked for */
export const kindsOn = (stop: Stop, n: number, kinds: readonly Kind[] = KINDS): Kind[] => kinds.filter((k) => stop.days[KINDS.indexOf(k)]! & (1 << n));
export const daysFor = (stop: Stop, kinds: readonly Kind[] = KINDS): Days => kinds.reduce((days, k) => days | stop.days[KINDS.indexOf(k)]!, 0);

/** 週一、五 and 每週6. A digit after 周 alone isn't a day: 中周3號 is a house */
const NAMED = /[週周期][一二三四五六日天]|(?:週|每周|星期)[1-7]/;
const RUN = /(?:[週周]|星期)([一二三四五六日天1-7](?:[、,，.．和及週周星期每]*[一二三四五六日天1-7])*)/g;
const LEAVES_OUT = /[不無停]|加收|假日|至|到/;

/**
 * Some names say days of their own, such as "(週一、週五收運)" in Taipei, where
 * the data's days are only the rule for the whole city. True when they aren't
 * the days in the data: then no date is worked out.
 */
export function nameDisagrees(stop: Stop): boolean {
  if (!NAMED.test(stop.place)) return false;
  let named = 0;
  for (const [, run = ""] of stop.place.matchAll(RUN)) for (const c of run) named |= "一二三四五六日".includes(c) ? 1 << "一二三四五六日".indexOf(c) : c === "天" ? 64 : c >= "1" && c <= "7" ? 1 << (Number(c) - 1) : 0;
  return LEAVES_OUT.test(stop.place) || named !== stop.days[0];
}

/** Before 4 in the morning: the data has the day, but not if it means the night before it or after it */
const NIGHT = 4 * 60;
/** Times past 24:00 say it themselves */
export const whichNight = (stop: Stop): boolean => stop.at < NIGHT;

export interface Next {
  /** Days since 1970: the day it really comes, also when it's past midnight */
  day: number;
  at: number;
  /** Minutes from now; below zero when it's there now */
  inMinutes: number;
  kinds: Kind[];
}

/** Undefined when there's nothing to say for sure. */
export function nextOf(stop: Stop, moment: number, kinds: readonly Kind[] = KINDS): Next | undefined {
  if (stop.odd || whichNight(stop) || nameDisagrees(stop)) return undefined;
  const now = inTaiwan(moment);
  // From yesterday on, for a truck that comes after midnight
  for (let ahead = -1; ahead <= 7; ahead++) {
    const day = now.day + ahead;
    const taken = kindsOn(stop, weekday(day), kinds);
    if (!taken.length) continue;
    const starts = ahead * DAY_MINUTES + stop.at - now.minutes;
    if (ahead * DAY_MINUTES + (stop.until ?? stop.at) - now.minutes < 0) continue;
    return { day: day + Math.floor(stop.at / DAY_MINUTES), at: stop.at % DAY_MINUTES, inMinutes: starts, kinds: taken };
  }
  return undefined;
}
