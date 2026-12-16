/** 入力欄（input / select）に共通の見た目 */
export const fieldClass =
  "block w-full rounded-sm border bg-white px-3 h-11 text-sm text-body " +
  "focus:outline-none focus:ring-2 focus:ring-gold-400/60 focus:border-gold-500 " +
  "disabled:bg-ivory-100 disabled:text-muted";

export const fieldBorder = (invalid: boolean) =>
  invalid ? "border-red-600" : "border-ivory-300";
