const yenFormatter = new Intl.NumberFormat("ja-JP");

/** 金額を「12,345」の形にする（小数は四捨五入） */
export function formatYen(amount: number): string {
  return yenFormatter.format(Math.round(amount));
}
