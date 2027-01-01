import Link from "next/link";
import { cn } from "@/lib/utils";

export function MedQRLogo({
  className,
  showSubtitle = false,
}: {
  className?: string;
  showSubtitle?: boolean;
}) {
  return (
    <Link
      href="/"
      className={cn(
        "inline-flex items-center gap-2.5 shrink-0 no-underline group",
        className
      )}
    >
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-[1.03]"
        style={{ background: "var(--color-accent)", color: "var(--color-accent-ink)" }}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" />
          <path d="M17.5 14v7M14 17.5h7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </span>
      <span className="flex flex-col leading-tight whitespace-nowrap">
        <span
          className="text-lg font-semibold tracking-tight"
          style={{
            color: "var(--color-ink)",
            fontFamily: "var(--font-display)",
            letterSpacing: "-0.025em",
            lineHeight: 1.05,
          }}
        >
          MedQR
        </span>
        {showSubtitle && (
          <span
            className="hidden sm:block text-[11px] font-medium"
            style={{ color: "var(--color-muted)", fontFamily: "var(--font-body)" }}
          >
            Compliance register
          </span>
        )}
      </span>
    </Link>
  );
}
