"use client";

import { useEffect, useRef, type ReactNode } from "react";

// Server content remains visible if JS or IntersectionObserver is unavailable.
export function Reveal({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current || !("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("arrived");
        observer.unobserve(entry.target);
      }
    });
    for (const section of root.current.children) {
      if (section.getBoundingClientRect().top >= window.innerHeight) observer.observe(section);
    }
    return () => observer.disconnect();
  }, []);
  return <div ref={root}>{children}</div>;
}
