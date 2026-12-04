import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

type ViewTransitionDoc = Document & {
  startViewTransition?: (update: () => void) => { finished: Promise<void> };
};

/**
 * Apply a state change inside a native View Transition: the browser
 * cross-fades a snapshot of the old UI into the new one on the compositor,
 * so there is never a blank frame (no blink). `kind` tags <html data-vt>
 * so CSS can tune the transition (e.g. "theme"). Instant fallback when the
 * API is missing (Firefox < 133, jsdom) or reduced motion is requested.
 */
export function smoothSwap(update: () => void, kind?: string): void {
  const doc = document as ViewTransitionDoc;
  if (!doc.startViewTransition || prefersReducedMotion()) {
    update();
    return;
  }
  const root = document.documentElement;
  if (kind) root.dataset.vt = kind;
  doc
    .startViewTransition(() => flushSync(update))
    .finished.finally(() => {
      if (kind) delete root.dataset.vt;
    });
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Keeps an element mounted for `exitMs` after `open` turns false so its exit
 * animation can play. Render while `mounted`, style with `data-state`.
 */
export function usePresence(open: boolean, exitMs = 320): boolean {
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    const t = window.setTimeout(() => setMounted(false), exitMs);
    return () => window.clearTimeout(t);
  }, [open, exitMs]);
  return mounted;
}

/** rAF-driven number tween (ease-out quart). Instant under reduced motion. */
export function useCountUp(target: number, duration = 900): number {
  const [value, setValue] = useState(0);
  const fromRef = useRef(0);

  useEffect(() => {
    const from = fromRef.current;
    if (prefersReducedMotion() || typeof requestAnimationFrame !== "function") {
      fromRef.current = target;
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const v = from + (target - from) * (1 - Math.pow(1 - t, 4));
      fromRef.current = v;
      setValue(v);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return value;
}
