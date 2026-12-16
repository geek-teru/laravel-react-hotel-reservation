import { cn } from "./cn";

export type Variant = "primary" | "secondary" | "ghost" | "inverse";
export type Size = "md" | "lg";

const variants: Record<Variant, string> = {
  primary:
    "bg-ink-800 text-ivory-50 hover:bg-ink-700 focus-visible:outline-gold-400",
  secondary:
    "border border-gold-500 text-gold-700 bg-transparent hover:bg-gold-500/10 focus-visible:outline-gold-500",
  ghost: "text-ink-700 hover:bg-ink-50 focus-visible:outline-ink-400",
  // 濃紺の背景（ヒーローなど）の上に置く
  inverse:
    "border border-gold-400 text-gold-300 hover:bg-gold-400/10 focus-visible:outline-gold-300",
};

const sizes: Record<Size, string> = {
  md: "h-10 px-5 text-sm",
  lg: "h-12 px-8 text-base",
};

/** ボタンの見た目のクラス。Link にも同じ見た目を当てるときに使う */
export function buttonClass({
  variant = "primary",
  size = "md",
  className,
}: { variant?: Variant; size?: Size; className?: string } = {}) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-sm font-medium tracking-wider transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
    variants[variant],
    sizes[size],
    className,
  );
}
