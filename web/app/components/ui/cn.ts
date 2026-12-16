/** className を空白区切りで連結する（falsy は捨てる） */
export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}
