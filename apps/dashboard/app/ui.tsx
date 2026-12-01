"use client";

import { Icon } from "./mark";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

export function SectionsMenu({ children }: { children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const details = menu.current!;
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || !details.open) return;
      details.open = false;
      details.querySelector("summary")?.focus();
    }
    function outside(event: PointerEvent) {
      if (details.open && event.target instanceof Node && !details.contains(event.target)) details.open = false;
    }
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
    };
  }, []);
  return (
    <details ref={menu} className="section-menu" onClick={(event) => {
      if (event.target instanceof Element && event.target.closest("a[href]")) {
        event.currentTarget.open = false;
      }
    }}>
      <summary>Sections <Icon name="chevron" size={14} /></summary>
      <div>{children}</div>
    </details>
  );
}

export function Copy({ value, label, text }: { value: string; label: string; text?: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState("done");
    } catch {
      setState("failed");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 1600);
  }
  const said = state === "done" ? "Copied" : state === "failed" ? "Copy failed, select the text instead" : "";
  return (
    <button type="button" className={text ? "btn ghost" : "icon-btn"} onClick={copy} data-state={state} aria-label={text ? undefined : label} title={said || label}>
      <Icon name={state === "done" ? "check" : state === "failed" ? "close" : "copy"} size={16} />
      {text && <span>{state === "done" ? "Copied" : state === "failed" ? "Copy failed" : text}</span>}
      <span role="status" className="sr-only">{said}</span>
    </button>
  );
}

// Re-reads the watcher feed while the tab is visible. The server renders every relative time
// against its own read, so a refresh also moves the countdowns.
export function AutoRefresh({ every }: { every: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, every);
    return () => clearInterval(id);
  }, [router, every]);
  return null;
}
