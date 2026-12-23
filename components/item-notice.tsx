"use client";

import { useEffect, useRef } from "react";
import { CheckCircle2 } from "lucide-react";

/**
 * Confirms an item action where it happened. Takes focus when it appears, so
 * screen readers read it and keyboard users continue from that spot in the
 * list. Render with the notice's `key` so each new action gets a fresh one.
 */
export function ItemNotice({ message }: { message: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView({ block: "center" });
  }, []);

  return (
    <div
      ref={ref}
      tabIndex={-1}
      className="focus-ring flex animate-rise-in items-center gap-2.5 rounded-md border border-success/30 bg-success/10 px-3.5 py-2.5 text-sm font-semibold text-success"
    >
      <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
      {message}
    </div>
  );
}
