import { ReactNode } from "react";

type BadgeVariant = "neutral" | "info" | "warning" | "success" | "danger";

interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: "text-slate-700 border-slate-200",
  info: "text-indigo-700 border-indigo-200",
  warning: "text-amber-700 border-amber-200",
  success: "text-emerald-700 border-emerald-200",
  danger: "text-rose-700 border-rose-200",
};

const Badge = ({ variant = "neutral", children }: BadgeProps) => (
  <span
    className={`inline-flex items-center rounded-full border bg-slate-50/90 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide shadow-sm ${VARIANT_CLASSES[variant]}`}
  >
    {children}
  </span>
);

export default Badge;
