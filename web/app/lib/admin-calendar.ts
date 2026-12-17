/**
 * 管理画面の在庫・料金カレンダーの日付計算（月の範囲、週ごとのマス、曜日）。
 * 日付は YYYY-MM-DD の文字列で扱い、タイムゾーンの影響を受けないよう UTC で計算する。
 */
import { todayInTokyo } from "./search-params";

export const WEEKDAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"];

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** month=YYYY-MM を読む。無い・不正なら今月（日本時間） */
export function parseMonth(
  value: string | null | undefined,
  today: string = todayInTokyo(),
): string {
  if (value && MONTH.test(value)) return value;
  return today.slice(0, 7);
}

/** YYYY-MM に n か月足す */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** 月の初日と末日 */
export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    from: `${month}-01`,
    to: `${month}-${String(last).padStart(2, "0")}`,
  };
}

/** YYYY-MM-DD の曜日（0=日〜6=土） */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * 月のカレンダーのマス（日曜始まりの週ごと）。月の外のマスは null。
 */
export function monthWeeks(month: string): Array<Array<string | null>> {
  const { from, to } = monthRange(month);
  const days = Number(to.slice(8));
  const cells: Array<string | null> = Array(weekdayOf(from)).fill(null);
  for (let d = 1; d <= days; d++) {
    cells.push(`${month}-${String(d).padStart(2, "0")}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: Array<Array<string | null>> = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** 2027-02 → 2027年2月 */
export function formatMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${y}年${m}月`;
}

/** 文言の中の日付（YYYY-MM-DD）を取り出す。422 の対象日をカレンダーで示すのに使う */
export function datesInMessages(messages: string[]): string[] {
  const found = new Set<string>();
  for (const message of messages) {
    for (const match of message.matchAll(/\d{4}-\d{2}-\d{2}/g)) {
      found.add(match[0]);
    }
  }
  return [...found].sort();
}
