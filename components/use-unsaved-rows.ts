"use client";

import { useEffect, useRef, useState } from "react";
import {
  batchRowStatus,
  parseSavedBatchRows,
  type BatchRow
} from "@/lib/batch-rows";

const LEAVE_MESSAGE =
  "Leave without saving? The items you typed will be lost.";

/**
 * Warns before unsaved batch rows are lost to a link, logging out or closing
 * the page. The Back button cannot be stopped, so rows are also kept in this
 * tab and put back when the batch page is opened again.
 */
export function useUnsavedRows({
  saleId,
  rows,
  onRestore
}: {
  saleId: number;
  rows: BatchRow[];
  onRestore: (rows: BatchRow[]) => void;
}) {
  const storageKey = `abel-log:batch-rows:${saleId}`;
  const [restored, setRestored] = useState(false);
  const leaving = useRef(false);
  const restore = useRef(onRestore);
  const unsaved = rows.some((row) => batchRowStatus(row) !== "empty");

  function forget() {
    leaving.current = true;
    try {
      window.sessionStorage.removeItem(storageKey);
    } catch {
      // Storage can be unavailable in locked-down browser modes.
    }
  }

  useEffect(() => {
    try {
      const saved = parseSavedBatchRows(window.sessionStorage.getItem(storageKey));
      if (saved) {
        restore.current(saved);
        setRestored(true);
      }
    } catch {
      // Without storage, the warnings below still work.
    }
  }, [storageKey]);

  useEffect(() => {
    try {
      if (unsaved) {
        window.sessionStorage.setItem(storageKey, JSON.stringify(rows));
      } else {
        window.sessionStorage.removeItem(storageKey);
      }
    } catch {
      // Without storage, the warnings below still work.
    }
  }, [rows, storageKey, unsaved]);

  useEffect(() => {
    if (!unsaved) return;

    function confirmLeaving(event: Event) {
      if (window.confirm(LEAVE_MESSAGE)) {
        forget();
      } else {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    function onClick(event: MouseEvent) {
      const link = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
      const opensElsewhere =
        event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey;
      // Links to this same page, such as the Batch tab, keep the rows.
      if (!link || opensElsewhere || link.pathname === window.location.pathname) {
        return;
      }
      confirmLeaving(event);
    }

    function onSubmit(event: SubmitEvent) {
      // Only logging out posts another form from the batch page.
      const form = event.target as HTMLFormElement;
      if (!form.elements.namedItem("description[]")) confirmLeaving(event);
    }

    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (!leaving.current) event.preventDefault();
    }

    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  });

  return { restored, markSaved: forget };
}
