/**
 * How texts are compared. `plain` and `joined` are adapted from
 * taiwan-garbage-truck-map (see THIRD_PARTY.md).
 */

/** A text from the data on one line, without control characters */
export const tidy = (text: string): string => (/[\p{C}\s"]/u.test(text) ? text.replace(/[\p{C}\s]+/gu, " ").replaceAll('"', "'").trim() : text);

const DIGITS = "一二三四五六七八九十";

/** 臺 as 台, full-width letters and digits as plain ones, "四段" as "4段" (the data writes both), lower case, single spaces. */
export function plain(text: string): string {
  return text
    .replace(/[\uFF01-\uFF5E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replaceAll("臺", "台")
    .replace(/([一二三四五六七八九十])段/g, (_, n: string) => `${DIGITS.indexOf(n) + 1}段`)
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** The same for a stop's text, also without spaces between Chinese characters and digits: "三段 346巷" is found by "三段346巷". */
export const joined = (text: string): string => plain(text).replace(/(?<=[\u4e00-\u9fff\d]) (?=[\u4e00-\u9fff\d])/g, "");
