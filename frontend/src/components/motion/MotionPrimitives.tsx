import React, { useEffect, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { DESIGN_TOKENS } from "../../design-system/tokens";

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = `${title} // TICKET//00`;
  }, [title]);
}

export function PageTransition({ children }: { children: React.ReactNode }) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: DESIGN_TOKENS.motion.durationSharp, ease: DESIGN_TOKENS.motion.easeSharp }}
    >
      {children}
    </motion.div>
  );
}

export function ScrollReveal({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{
        duration: DESIGN_TOKENS.motion.durationSharp,
        delay,
        ease: DESIGN_TOKENS.motion.easeSharp,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function ParallaxLayer({
  children,
  amplitude = 8,
  className = "",
}: {
  children: React.ReactNode;
  amplitude?: number;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 600], [0, prefersReduced ? 0 : amplitude * 4]);

  return (
    <motion.div style={{ y }} className={className}>
      {children}
    </motion.div>
  );
}

/**
 * Desktop-only precision reticle cursor (Section 28).
 * Automatically disabled on touch devices and when prefers-reduced-motion is active.
 */
export function CustomCursor() {
  const prefersReduced = useReducedMotion();
  const [enabled, setEnabled] = useState(false);
  const [pos, setPos] = useState({ x: -100, y: -100 });
  const [mode, setMode] = useState<"default" | "clickable" | "view" | "drag">("default");

  useEffect(() => {
    if (prefersReduced || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (!mq.matches || window.innerWidth < 1024) return;
    setEnabled(true);

    const onResize = () => setEnabled(mq.matches && window.innerWidth >= 1024);
    const onMove = (e: MouseEvent) => {
      setPos({ x: e.clientX, y: e.clientY });
      const target = e.target as HTMLElement | null;
      const tagged = target?.closest<HTMLElement>("[data-cursor]");
      const attr = tagged?.getAttribute("data-cursor");
      if (attr === "view" || attr === "drag" || attr === "clickable") {
        setMode(attr);
      } else if (target?.closest("a, button, input, select")) {
        setMode("clickable");
      } else {
        setMode("default");
      }
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("resize", onResize);
    };
  }, [prefersReduced]);

  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 pointer-events-none z-[90] transition-transform duration-75"
      style={{
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
      }}
    >
      {mode === "view" || mode === "drag" ? (
        <div className="-translate-x-1/2 -translate-y-1/2 px-2 py-0.5 border-2 border-[var(--border-ink)] bg-[var(--accent-signal)] text-[var(--accent-signal-ink)] font-mono-tech text-xs font-extrabold uppercase">
          [ {mode.toUpperCase()} ]
        </div>
      ) : (
        <div
          className={`-translate-x-1/2 -translate-y-1/2 border-2 border-[var(--accent-signal)] transition-all duration-100 ${
            mode === "clickable" ? "w-5 h-5 rotate-45" : "w-3.5 h-3.5"
          }`}
        />
      )}
    </div>
  );
}
