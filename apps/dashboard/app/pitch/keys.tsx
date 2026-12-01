"use client";
import { useEffect } from "react";

export default function Keys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement).closest("input, select, textarea, button"))
        return;
      const slides = [...document.querySelectorAll<HTMLElement>(".pitch .slide")];
      const at = slides.reduce(
        (best, s, i) =>
          Math.abs(s.getBoundingClientRect().top) <
          Math.abs(slides[best].getBoundingClientRect().top)
            ? i
            : best,
        0,
      );
      const fits = slides[at].offsetHeight <= innerHeight + 1;
      const step =
        ["ArrowRight", "PageDown"].includes(e.key) ||
        (fits && ["ArrowDown", " "].includes(e.key) && !e.shiftKey)
          ? 1
          : ["ArrowLeft", "PageUp"].includes(e.key) ||
              (fits && (e.key === "ArrowUp" || (e.key === " " && e.shiftKey)))
            ? -1
            : e.key === "Home"
              ? -at
              : e.key === "End"
                ? slides.length - 1 - at
                : 0;
      if (!step) return;
      e.preventDefault();
      const next = Math.min(slides.length - 1, Math.max(0, at + step));
      if (next) slides[next].scrollIntoView();
      else scrollTo({ top: 0 });
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  return null;
}
