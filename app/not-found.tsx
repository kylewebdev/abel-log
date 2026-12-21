import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-5 py-10 text-center">
      <h1 className="font-display text-2xl font-extrabold tracking-tight">
        Page not found
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        This page may have been moved or deleted.
      </p>
      <Button asChild variant="accent" className="mt-5">
        <Link href="/sales">Go to all sales</Link>
      </Button>
    </main>
  );
}
