/** Days and times in Taiwan, which has no summer time. */
const HOUR = 3_600_000;
export const DAY_MINUTES = 1440;

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export interface Now {
  /** Days since 1970 */
  day: number;
  /** Minutes after midnight */
  minutes: number;
}
export function inTaiwan(at: number): Now {
  const minutes = Math.floor((at + 8 * HOUR) / 60_000);
  return { day: Math.floor(minutes / DAY_MINUTES), minutes: minutes % DAY_MINUTES };
}

/** Monday is 0. The first day of 1970 was a Thursday */
export const weekday = (day: number): number => (((day + 3) % 7) + 7) % 7;
export const weekdayName = (n: number): string => WEEKDAYS[n] ?? "";

const two = (n: number): string => String(n).padStart(2, "0");
/** "19:05", and "25:05" for 1505 minutes */
export const pastMidnight = (minutes: number): string => `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
/** "19:05", also for 1505 minutes: "01:05" */
export const clock = (minutes: number): string => pastMidnight(minutes % DAY_MINUTES);
/** "Thu 24 Dec" */
export function sayDay(day: number): string {
  const date = new Date(day * 24 * HOUR);
  return `${weekdayName(weekday(day))} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
}
export function sayMoment(at: number): string {
  const { day, minutes } = inTaiwan(at);
  return `${sayDay(day)} ${new Date(day * 24 * HOUR).getUTCFullYear()} ${clock(minutes)}`;
}

/** "Mon Tue Thu Fri Sat", "every day" */
export const sayDays = (days: number): string => (days === 127 ? "every day" : WEEKDAYS.filter((_, i) => days & (1 << i)).join(" "));
