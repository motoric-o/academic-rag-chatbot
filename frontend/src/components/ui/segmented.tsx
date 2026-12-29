/**
 * Segmented — calm gliding segmented control (Liquid Glass `travel` verb).
 *
 * Uses compositor-accelerated `clip-path: inset(...)` instead of animating
 * `width`, so the active lens glides across variable-width tabs with zero
 * layout thrashing and crisp corners. `variant="lens"` renders as a true
 * floating Liquid Glass capsule with subtle pointer-following highlight.
 */

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  title?: string;
  ariaLabel?: string;
  disabled?: boolean;
}

interface SegmentedProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: "xs" | "sm" | "md" | "lg";
  variant?: "frost" | "lens";
  stretch?: boolean;
  className?: string;
}

const SIZES = {
  xs: "h-6 px-2 text-[11px] gap-1 rounded-[7px]",
  sm: "h-7 px-2.5 text-xs gap-1.5 rounded-lg",
  md: "h-8 px-3 text-[13px] gap-1.5 rounded-[10px]",
  lg: "h-9 px-3.5 text-[13px] gap-1.5 rounded-xl",
} as const;

const PILL_RADIUS = {
  xs: "7px",
  sm: "8px",
  md: "10px",
  lg: "11px",
} as const;

interface LensBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = "sm",
  variant = "frost",
  stretch = false,
  className,
}: SegmentedProps<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [box, setBox] = useState<LensBox | null>(null);
  const activeIndex = options.findIndex((o) => o.value === value);
  const tabStop = options[activeIndex] && !options[activeIndex].disabled
    ? activeIndex
    : options.findIndex((o) => !o.disabled);

  useLayoutEffect(() => {
    const measure = () => {
      const track = trackRef.current;
      const el = btnRefs.current[activeIndex];
      if (!track || !el) return setBox(null);
      if (!track.clientWidth) return;
      const left = el.offsetLeft;
      const right = Math.max(0, track.clientWidth - (el.offsetLeft + el.offsetWidth));
      const top = el.offsetTop;
      const bottom = track.clientHeight - top - el.offsetHeight;
      setBox((prev) =>
        prev && prev.left === left && prev.right === right && prev.top === top && prev.bottom === bottom
          ? prev
          : { left, right, top, bottom },
      );
    };
    // The observer runs before paint, after layout. Avoid forcing a new page to lay out here.
    if (typeof ResizeObserver === "undefined" || !trackRef.current) return measure();
    const ro = new ResizeObserver(measure);
    ro.observe(trackRef.current);
    btnRefs.current.forEach((button) => button && ro.observe(button));
    return () => ro.disconnect();
  }, [activeIndex, options.length]);

  const isLens = variant === "lens";

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!isLens || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    trackRef.current.style.setProperty("--px", `${e.clientX - rect.left}px`);
    trackRef.current.style.setProperty("--py", `${e.clientY - rect.top}px`);
  }

  return (
    <div
      ref={trackRef}
      role="group"
      aria-label={ariaLabel}
      onPointerMove={isLens ? onPointerMove : undefined}
      onKeyDown={(event) => {
        const buttons = btnRefs.current.filter((b): b is HTMLButtonElement => !!b && !b.disabled);
        const index = buttons.findIndex((b) => b === event.target);
        if (index < 0) return;
        const next = {
          ArrowLeft: (index + buttons.length - 1) % buttons.length,
          ArrowRight: (index + 1) % buttons.length,
          Home: 0,
          End: buttons.length - 1,
        }[event.key];
        if (typeof next !== "number") return;
        event.preventDefault();
        buttons[next].focus();
        buttons[next].click();
      }}
      data-segmented
      className={cn(
        "group/track relative isolate inline-flex min-w-0 max-w-full flex-wrap items-center gap-y-1 p-1",
        isLens ? "glass rounded-2xl" : "frost-inset rounded-xl",
        stretch && "flex w-full",
        className,
      )}
    >
      {/* Subtle Liquid Glass pointer highlight on floating nav capsule */}
      {isLens && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-20 rounded-[inherit] opacity-0 transition-opacity duration-[var(--dur-base)] ease-standard group-hover/track:opacity-100"
          style={{
            background:
              "radial-gradient(120px circle at var(--px, 50%) var(--py, 50%), var(--hl), transparent 72%)",
          }}
        />
      )}

      {/* Compositor-only gliding lens (clip-path avoids layout/width jank) */}
      {box && (
        <span
          aria-hidden
          className="lens pointer-events-none absolute inset-0 -z-10"
          style={{
            clipPath: `inset(${box.top}px ${box.right}px ${box.bottom}px ${box.left}px round ${PILL_RADIUS[size]})`,
            transition: "clip-path var(--dur-medium) var(--ease-out)",
          }}
        />
      )}

      {options.map((opt, i) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              btnRefs.current[i] = el;
            }}
            type="button"
            aria-pressed={active}
            tabIndex={i === tabStop ? 0 : -1}
            aria-label={opt.ariaLabel}
            title={opt.title}
            disabled={opt.disabled}
            onClick={() => onChange(opt.value)}
            className={cn(
              "relative inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-[color,scale] duration-[var(--dur-base)] ease-out enabled:active:scale-[0.97] active:duration-[var(--dur-micro)] disabled:cursor-not-allowed disabled:opacity-40",
              SIZES[size],
              stretch ? "flex-auto" : "grow",
              active
                ? "text-slate-900"
                : "text-slate-500 hover:text-slate-800",
            )}
          >
            {opt.icon && (
              <span
                aria-hidden
                className={cn(
                  "inline-flex transition-colors duration-[var(--dur-base)] ease-standard [&>svg]:size-[1.05em]",
                  active ? "text-slate-900" : "text-slate-400",
                )}
              >
                {opt.icon}
              </span>
            )}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
