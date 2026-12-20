import { cn } from "@/lib/utils";

interface LogoMarkProps {
  className?: string;
  /** Single-colour version: everything follows the current text colour. */
  mono?: boolean;
}

/** A road narrowing towards a directional arrow, crossed by fog lines. */
export function LogoMark({ className, mono = false }: LogoMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("size-7", className)}
    >
      <g className={mono ? undefined : "text-cyan"} stroke="currentColor" opacity={mono ? 0.55 : 1}>
        <path d="M3 15.5h7.5M21.5 15.5H29M2.5 21.5h6M23.5 21.5h6" />
      </g>
      <g className={mono ? undefined : "text-primary"} stroke="currentColor">
        <path d="M9.5 28.5 13.6 10M22.5 28.5 18.4 10" />
        <path d="M11 9.2 16 3.5l5 5.7" />
        <path d="M16 27.5v-3M16 20v-3" opacity="0.7" />
      </g>
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className="text-[17px] font-semibold tracking-tight text-foreground">FogGuard</span>
    </span>
  );
}
