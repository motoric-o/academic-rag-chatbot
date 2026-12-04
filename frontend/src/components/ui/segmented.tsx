/**
 * Segmented — gliding segmented control (21st.dev segmented-control / soft-tabs,
 * liquid-glass-tab-bar for the `lens` variant).
 *
 * The active pill is one absolutely-positioned element moved with
 * transform + width on a critically damped curve: no spring, no overshoot.
 * Segments stay real <button aria-pressed> so they remain keyboard and
 * screen-reader friendly.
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
  xs: "h-6 px-2 text-[11px] gap-1 rounded-md",
  sm: "h-7 px-2.5 text-xs gap-1.5 rounded-lg",
  md: "h-8 px-3 text-[13px] gap-1.5 rounded-[10px]",
  lg: "h-10 px-4 text-sm gap-2 rounded-xl",
} as const;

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
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  const activeIndex = options.findIndex((o) => o.value === value);

  useLayoutEffect(() => {
    const measure = () => {
      const el = btnRefs.current[activeIndex];
      if (!el) return setPill(null);
      const next = { x: el.offsetLeft, w: el.offsetWidth };
      setPill((p) => (p && p.x === next.x && p.w === next.w ? p : next));
    };
    measure();
    // Re-measure when fonts load or the track resizes (absent in jsdom).
    if (typeof ResizeObserver === "undefined" || !trackRef.current) return;
    const ro = new ResizeObserver(measure);
    ro.observe(trackRef.current);
    return () => ro.disconnect();
  }, [activeIndex, options.length]);

  const isLens = variant === "lens";

  return (
    <div
      ref={trackRef}
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "relative isolate inline-flex items-center p-1",
        // Lens track is static chrome on a static canvas: frost (no backdrop
        // blur) so Chrome never re-blurs/flickers it while pages animate.
        isLens ? "frost rounded-2xl" : "frost-inset rounded-xl",
        stretch && "flex w-full",
        className,
      )}
    >
      {pill && (
        <span
          aria-hidden
          className={cn(
            "absolute top-1 bottom-1 left-0 -z-10",
            isLens ? "lens rounded-xl" : "rounded-lg bg-surface shadow-[0_1px_2px_rgb(0_0_0/0.12),0_0_0_1px_var(--edge)]",
          )}
          style={{
            width: pill.w,
            transform: `translate3d(${pill.x}px,0,0)`,
            transition:
              "transform .48s var(--ease-glide), width .48s var(--ease-glide)",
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
            aria-label={opt.ariaLabel}
            title={opt.title}
            disabled={opt.disabled}
            onClick={() => onChange(opt.value)}
            className={cn(
              "group/seg relative inline-flex shrink-0 items-center justify-center font-semibold whitespace-nowrap transition-[color,transform] duration-300 ease-glide disabled:cursor-not-allowed disabled:opacity-40",
              SIZES[isLens ? "lg" : size],
              stretch && "flex-1",
              active
                ? isLens
                  ? "text-slate-900"
                  : "text-blue-700"
                : "text-slate-500 hover:text-slate-800",
            )}
          >
            {opt.icon && (
              <span
                aria-hidden
                className={cn(
                  "inline-flex transition-transform duration-500 ease-glide [&>svg]:size-[1.1em]",
                  isLens && active && "-translate-y-px text-blue-600",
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
