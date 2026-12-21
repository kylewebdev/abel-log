import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Form/permission error box. `role="alert"` has screen readers announce it. */
export function ErrorMessage({
  id,
  className,
  children
}: {
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      id={id}
      role="alert"
      className={cn(
        "mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm font-semibold text-destructive",
        className
      )}
    >
      {children}
    </div>
  );
}
