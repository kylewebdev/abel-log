"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Above this share of the screen, the top bars scroll away with the page. */
const MAX_BAR_SHARE = 0.55;

/** A bottom bar taller than this share on its own scrolls with the page too. */
const MAX_BOTTOM_BAR_SHARE = 0.4;

/**
 * Measures every `data-sticky-bar` element so the bars adapt to the space they
 * really take, whatever text size the browser is set to:
 *
 * - `--app-header-height` keeps the sale header docked under the app header.
 * - `data-tight-bars` on <html> releases the top bars (see globals.css) when
 *   the bars together would cover more than about half the screen. Its value is
 *   "all" when the bottom bar is too tall to stay docked as well.
 */
export function StickyBars() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    const bars = Array.from(
      document.querySelectorAll<HTMLElement>("[data-sticky-bar]")
    );
    let width = window.innerWidth;

    function measure() {
      const header = document.querySelector<HTMLElement>("header[data-sticky-bar]");
      if (header) {
        root.style.setProperty("--app-header-height", `${header.offsetHeight}px`);
      }
      const height = (group: HTMLElement[]) =>
        group.reduce((sum, bar) => sum + bar.offsetHeight, 0);
      const bottom = height(
        bars.filter((bar) => bar.dataset.stickyBar === "bottom")
      );

      if (height(bars) <= window.innerHeight * MAX_BAR_SHARE) {
        root.removeAttribute("data-tight-bars");
      } else {
        root.dataset.tightBars =
          bottom > window.innerHeight * MAX_BOTTOM_BAR_SHARE ? "all" : "top";
      }
    }

    // Phones change only the height when the address bar slides away. Ignoring
    // that keeps the bars from switching in the middle of a scroll.
    function onResize() {
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        measure();
      }
    }

    const observer = new ResizeObserver(measure);
    bars.forEach((bar) => observer.observe(bar));
    window.addEventListener("resize", onResize);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", onResize);
      root.removeAttribute("data-tight-bars");
      root.style.removeProperty("--app-header-height");
    };
  }, [pathname]);

  return null;
}
