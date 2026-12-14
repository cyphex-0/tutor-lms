import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface SubjectPillProps {
  name: string;
  colorHex: string;
  className?: string;
}

/**
 * Accessible subject badge that pairs a color dot with the subject name
 * so status/category is never conveyed by color alone.
 */
export function SubjectPill({ name, colorHex, className }: SubjectPillProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm border border-border bg-muted/60 px-2.5 py-1 text-xs font-medium text-foreground",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="size-2 shrink-0 rounded-full"
        style={{ backgroundColor: colorHex }}
      />
      <span className="truncate">{name}</span>
    </span>
  );
}

interface SubjectTogglePillProps {
  name: string;
  colorHex: string;
  selected: boolean;
  disabled?: boolean;
  onToggle: () => void;
}

/**
 * Interactive 44px+ touch-target pill for toggling subject assignments.
 */
export function SubjectTogglePill({
  name,
  colorHex,
  selected,
  disabled = false,
  onToggle,
}: SubjectTogglePillProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={selected}
      className={cn(
        "inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50",
        selected
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-foreground hover:bg-muted",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-2.5 shrink-0 rounded-full",
          selected && "ring-1 ring-primary-foreground/60",
        )}
        style={{ backgroundColor: colorHex }}
      />
      <span>{name}</span>
      {selected && (
        <Check className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
      )}
    </button>
  );
}
