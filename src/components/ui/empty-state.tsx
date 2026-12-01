import { WarningCircle } from "@phosphor-icons/react/dist/ssr";
import { CategoryIcon } from "./category-icon";
import { cn } from "@/lib/format";

export function EmptyState({
  icon = "Wallet",
  title,
  description,
  action,
  className,
}: {
  icon?: string;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl bg-white border border-[#141916]/[0.08] px-6 py-10 text-center flex flex-col items-center justify-center",
        className
      )}
    >
      <div className="w-10 h-10 rounded-xl bg-[#F6F7F4] border border-[#141916]/[0.06] text-[#5A655E] flex items-center justify-center mb-3">
        <CategoryIcon name={icon} size={18} weight="regular" />
      </div>
      <h3 className="text-sm font-medium text-[#141916]">{title}</h3>
      <p className="mt-1 text-xs text-[#5A655E] max-w-[42ch] leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl bg-[#C83E37]/[0.08] border border-[#C83E37]/20 p-4 flex items-center justify-between gap-4"
    >
      <div className="flex items-center gap-2.5 text-xs text-[#B3322B]">
        <WarningCircle size={16} weight="regular" className="shrink-0" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg bg-[#C83E37] hover:bg-[#B3322B] text-white px-3 py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer shrink-0"
        >
          Coba lagi
        </button>
      )}
    </div>
  );
}

export function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-xl bg-[#EAECE6]", className)}
    />
  );
}
