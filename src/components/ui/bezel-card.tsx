import { cn } from "@/lib/format";

export function BezelCard({
  children,
  className,
  innerClassName,
  variant = "default",
}: {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  variant?: "default" | "teal-hero" | "teal-tinted";
}) {
  if (variant === "teal-hero") {
    return (
      <div
        className={cn(
          "rounded-2xl bg-[#103D2E] text-white border border-[#0D6E52]/30 shadow-[0_1px_2px_rgba(20,25,22,0.06),inset_0_1px_0_rgba(255,255,255,0.08)]",
          className
        )}
      >
        <div
          className={cn(
            "h-full p-5 md:p-6 flex flex-col justify-between",
            innerClassName
          )}
        >
          {children}
        </div>
      </div>
    );
  }

  if (variant === "teal-tinted") {
    return (
      <div
        className={cn(
          "rounded-2xl bg-[#EFF5F2] border border-[#0D6E52]/[0.12]",
          className
        )}
      >
        <div className={cn("h-full p-5 md:p-6", innerClassName)}>
          {children}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-2xl bg-white border border-[#141916]/[0.08] shadow-[0_1px_2px_rgba(20,25,22,0.04)]",
        className
      )}
    >
      <div className={cn("h-full p-5 md:p-6", innerClassName)}>
        {children}
      </div>
    </div>
  );
}
