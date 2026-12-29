import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

let swapId = 0;

/**
 * Apply a state change inside a native View Transition: the browser
 * cross-fades a snapshot of the old UI into the new one on the compositor,
 * so there is never a blank frame (no blink). `kind` tags <html data-vt>
 * so CSS can tune the transition (e.g. "theme"). Instant fallback when the
 * API is missing (Firefox < 133, jsdom) or reduced motion is requested.
 */
export function smoothSwap(update: () => void, kind: "theme" | "layout"): void {
  if (!document.startViewTransition || prefersReducedMotion()) {
    update();
    return;
  }
  const root = document.documentElement;
  const id = ++swapId;
  root.dataset.vt = kind;
  const transition = document.startViewTransition(() => flushSync(update));
  // A newer shortcut can supersede the snapshot. The DOM update still runs.
  transition.ready.catch((error) => {
    if (error.name !== "AbortError") throw error;
  });
  transition.finished.finally(() => {
    if (id === swapId) delete root.dataset.vt;
  });
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Keeps an element mounted for `exitMs` after `open` turns false so its exit
 * animation can dissolve cleanly in place (150 ms default per calm-fluid-ui).
 */
export function usePresence(open: boolean, exitMs = 150): boolean {
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    const t = window.setTimeout(() => setMounted(false), exitMs);
    return () => window.clearTimeout(t);
  }, [open, exitMs]);
  return open || mounted;
}

/** rAF-driven number tween (ease-out quart, 400 ms token). Instant under reduced motion. */
export function useCountUp(target: number, duration = 400): number {
  const [value, setValue] = useState(target);
  const fromRef = useRef(target);

  useEffect(() => {
    const from = fromRef.current;
    if (from === target) return;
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
