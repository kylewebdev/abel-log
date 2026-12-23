"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Plus, Save, Trash2 } from "lucide-react";
import { batchRowStatus, type BatchRow } from "@/lib/batch-rows";
import { createBatchItemsAction } from "@/lib/actions";
import { ActionForm, FieldError } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ItemPriceFields } from "@/components/item-price-fields";
import { ReportGroupPicker } from "@/components/report-group-picker";
import { SubmitButton } from "@/components/submit-button";
import { useUnsavedRows } from "@/components/use-unsaved-rows";

type Row = BatchRow & { id: number };

let rowCounter = 0;
function blankRow(): Row {
  rowCounter += 1;
  return {
    id: rowCounter,
    description: "",
    price: "",
    quantity: "1"
  };
}

export function BatchEntryForm({
  saleId,
  reportGroups
}: {
  saleId: number;
  reportGroups: {
    id: number;
    name: string;
    color: string;
  }[];
}) {
  const [rows, setRows] = useState<Row[]>(() => [blankRow(), blankRow(), blankRow()]);
  const { restored, markSaved } = useUnsavedRows({
    saleId,
    rows,
    onRestore: (saved) =>
      setRows(saved.map((row) => ({ ...blankRow(), ...row })))
  });

  const listRef = useRef<HTMLDivElement>(null);
  const focusRowIndex = useRef<number | null>(null);

  // Deleting a row removes the focused button. Move focus to the button of the
  // row that took its place so keyboard users keep their spot.
  useEffect(() => {
    if (focusRowIndex.current !== null) {
      listRef.current
        ?.querySelectorAll<HTMLButtonElement>("[data-remove-row]")
        [focusRowIndex.current]?.focus();
      focusRowIndex.current = null;
    }
  }, [rows]);

  const { filledCount, partialCount, invalidPriceCount, invalidQuantityCount } = useMemo(
    () =>
      rows.reduce(
        (counts, row) => {
          const status = batchRowStatus(row);
          if (status === "ready") counts.filledCount += 1;
          if (status === "incomplete") counts.partialCount += 1;
          if (status === "invalidPrice") counts.invalidPriceCount += 1;
          if (status === "invalidQuantity") counts.invalidQuantityCount += 1;

          return counts;
        },
        { filledCount: 0, partialCount: 0, invalidPriceCount: 0, invalidQuantityCount: 0 }
      ),
    [rows]
  );

  function updateRow(id: number, patch: Partial<Row>) {
    setRows((current) =>
      current.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  }

  function addRow() {
    setRows((current) => [...current, blankRow()]);
  }

  function removeRow(id: number) {
    const index = rows.findIndex((row) => row.id === id);
    focusRowIndex.current = Math.max(0, Math.min(index, rows.length - 2));
    setRows((current) =>
      current.length === 1
        ? current.map((row) =>
            row.id === id ? { ...row, description: "", price: "", quantity: "1" } : row
          )
        : current.filter((row) => row.id !== id)
    );
  }

  const saveDisabled =
    filledCount === 0 || invalidPriceCount > 0 || invalidQuantityCount > 0;
  const saveHelp =
    invalidPriceCount > 0
      ? "Prices must be a number, like 12.50."
      : invalidQuantityCount > 0
      ? "Quantity must be a whole number of at least 1."
      : filledCount === 0
      ? partialCount > 0
        ? "Complete an item to turn on Save items."
        : "Add a description and price to turn on Save items."
      : partialCount > 0
        ? `${filledCount} ready. ${partialCount} incomplete ${partialCount === 1 ? "row will" : "rows will"} be skipped.`
        : `${filledCount} ${filledCount === 1 ? "item is" : "items are"} ready to save.`;

  return (
    <ActionForm
      action={createBatchItemsAction}
      onRedirect={(digest) => {
        // Being sent to log in again is also a redirect, but saves nothing.
        if (digest.includes("batchSaved=")) markSaved();
      }}
    >
      <input type="hidden" name="saleId" value={saleId} />

      <div className="mb-4 space-y-3">
        <ReportGroupPicker saleId={saleId} groups={reportGroups} />
        <FieldError name="reportGroupId" />
      </div>

      {restored ? (
        <p role="status" className="mb-4 text-sm font-semibold">
          Your unsaved items from earlier are back.
        </p>
      ) : null}

      <div ref={listRef} className="space-y-3">
        {rows.map((row, index) => {
          const hasDescription = Boolean(row.description.trim());
          const hasPrice = Boolean(row.price.trim());
          const status = batchRowStatus(row);
          const descriptionId = `batch-description-${row.id}`;

          return (
            <fieldset
              key={row.id}
              className="min-w-0 space-y-3 rounded-lg border border-border bg-card p-3 shadow-sm"
            >
              <legend className="sr-only">Item {index + 1}</legend>
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="stamp text-xs font-bold text-foreground">
                    Item {index + 1}
                  </span>
                  {status === "ready" ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-success">
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      Ready
                    </span>
                  ) : status === "invalidPrice" ? (
                    <span className="text-xs font-semibold text-destructive">
                      Check price
                    </span>
                  ) : status === "invalidQuantity" ? (
                    <span className="text-xs font-semibold text-destructive">
                      Check quantity
                    </span>
                  ) : status === "incomplete" ? (
                    <span className="text-xs font-semibold text-muted-foreground">
                      Incomplete
                    </span>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => removeRow(row.id)}
                  data-remove-row
                  aria-label={`${rows.length === 1 ? "Clear" : "Delete"} row for item ${index + 1}`}
                  className="shrink-0 text-destructive hover:text-destructive"
                >
                  <Trash2 aria-hidden="true" />
                  {rows.length === 1 ? "Clear row" : "Delete row"}
                </Button>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={descriptionId}>Item or bundle sold</Label>
                <Input
                  id={descriptionId}
                  name="description[]"
                  value={row.description}
                  onChange={(event) =>
                    updateRow(row.id, { description: event.target.value })
                  }
                  placeholder="Bundle of garden tools"
                  className="font-semibold"
                  autoComplete="off"
                />
              </div>

              <ItemPriceFields
                idPrefix={`batch-${row.id}-`}
                batch
                quantity={row.quantity}
                price={row.price}
                onChange={(patch) => updateRow(row.id, patch)}
                required={hasDescription && hasPrice}
              />
            </fieldset>
          );
        })}
      </div>

      <Button
        type="button"
        variant="outline"
        size="lg"
        onClick={addRow}
        className="mt-3 w-full border-dashed"
      >
        <Plus aria-hidden="true" />
        Add another item
      </Button>

      <div data-sticky-bar="bottom" className="pb-safe sticky bottom-0 -mx-4 mt-6 border-t border-border bg-card px-4 py-3 backdrop-blur-md md:-mx-6 md:px-6">
        <div className="mx-auto max-w-6xl space-y-2 sm:flex sm:items-center sm:gap-4 sm:space-y-0">
          <p
            id="batch-save-help"
            className="text-sm font-medium text-muted-foreground sm:max-w-sm"
            aria-live="polite"
          >
            {saveHelp}
          </p>
          <SubmitButton
            pendingLabel="Saving…"
            size="xl"
            variant="accent"
            className="w-full flex-1"
            disabled={saveDisabled}
            aria-describedby="batch-save-help"
            title={saveDisabled ? saveHelp : undefined}
          >
            <Save aria-hidden="true" />
            Save {filledCount > 0 ? `${filledCount} ` : ""}item
            {filledCount === 1 ? "" : "s"}
          </SubmitButton>
        </div>
      </div>
    </ActionForm>
  );
}
