import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Archive, RotateCcw, Save, Trash2 } from "lucide-react";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import {
  archiveSoldItemAction,
  deleteSoldItemAction,
  restoreSoldItemAction,
  updateSoldItemAction
} from "@/lib/actions";
import { canDeleteItem, canManageItem } from "@/lib/permissions";
import { centsToInput, itemLabel, saleTitle } from "@/lib/format";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { SingleItemPriceFields } from "@/components/item-price-fields";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ConfirmButton } from "@/components/confirm-button";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ErrorMessage } from "@/components/error-message";
import { ReportGroupBadge } from "@/components/report-group-badge";

export const metadata: Metadata = { title: "Edit item" };

export default async function EditItemPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const itemId = Number(id);

  if (!Number.isInteger(itemId)) {
    notFound();
  }

  const item = await prisma.soldItem.findUnique({
    where: { id: itemId },
    include: {
      reportGroup: true,
      estateSale: {
        include: {
          reportGroups: {
            orderBy: [{ isActive: "desc" }, { createdAt: "asc" }, { id: "asc" }]
          }
        }
      }
    }
  });

  if (!item) {
    notFound();
  }

  const isManager = user.role === Role.MANAGEMENT;
  const mayDeleteItem = canDeleteItem(user, item);

  if (!canManageItem(user, item) || (!isManager && item.isArchived)) {
    redirect(`/sales/${item.estateSaleId}?error=permission`);
  }

  const paramsValue = (await searchParams) ?? {};
  const next =
    typeof paramsValue.next === "string"
      ? paramsValue.next
      : `/sales/${item.estateSaleId}`;

  return (
    <AppShell user={user} focus>
      <div className="mx-auto max-w-2xl">
        <Breadcrumbs
          items={[
            { label: "All sales", href: "/sales" },
            {
              label: saleTitle(item.estateSale),
              href: `/sales/${item.estateSaleId}`
            },
            { label: "Edit item" }
          ]}
          className="-ml-1 mb-3"
        />

        <div className="mb-4 flex items-center gap-2">
          <Badge variant={item.isArchived ? "muted" : "secondary"}>
            {item.isArchived ? "Archived item" : "Edit item"}
          </Badge>
          {item.estateSale.reportGroups.length > 0 ? (
            <ReportGroupBadge group={item.reportGroup} showUnassigned />
          ) : null}
        </div>
        <h1 className="font-display text-2xl font-extrabold leading-tight tracking-tight">
          {itemLabel(item)}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {saleTitle(item.estateSale)}
        </p>

        {paramsValue.error === "missing" ? (
          <ErrorMessage className="mb-0 mt-4">
            Description and final sold price are required.
          </ErrorMessage>
        ) : null}
        {paramsValue.error === "group" ? (
          <ErrorMessage className="mb-0 mt-4">
            Choose a report group that belongs to this sale.
          </ErrorMessage>
        ) : null}
        {paramsValue.error === "quantity" ? (
          <ErrorMessage className="mb-0 mt-4">
            Quantity must be a whole number of at least 1.
          </ErrorMessage>
        ) : null}

        <form id="edit-item-form" action={updateSoldItemAction} className="mt-5 space-y-4">
          <input type="hidden" name="itemId" value={item.id} />
          <input type="hidden" name="next" value={next} />
          {item.estateSale.reportGroups.length > 0 ? (
            <div className="space-y-1.5">
              <Label htmlFor="reportGroupId">Report group</Label>
              <Select
                id="reportGroupId"
                name="reportGroupId"
                defaultValue={item.reportGroupId ? String(item.reportGroupId) : ""}
                className="font-bold"
                aria-describedby="report-group-help"
              >
                <option value="">Unassigned</option>
                {item.estateSale.reportGroups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                    {group.isActive ? "" : " (paused)"}
                  </option>
                ))}
              </Select>
              <p id="report-group-help" className="text-xs text-muted-foreground">
                Correct the group here if this item was logged under the wrong one.
              </p>
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="description">Item description</Label>
            <Input
              id="description"
              name="description"
              defaultValue={item.itemDescription}
              className="h-14 text-lg font-semibold"
              required
            />
          </div>
          <SingleItemPriceFields
            defaultQuantity={item.quantity}
            defaultPrice={centsToInput(item.finalSoldPriceCents)}
          />

        </form>

        <div className="mt-6 flex flex-wrap gap-2 border-t border-border pt-4">
          {!item.isArchived ? (
            <form action={archiveSoldItemAction}>
              <input type="hidden" name="itemId" value={item.id} />
              <input type="hidden" name="next" value={next} />
              <Button type="submit" variant="outline">
                <Archive aria-hidden="true" />
                Archive item
              </Button>
            </form>
          ) : isManager ? (
            <form action={restoreSoldItemAction}>
              <input type="hidden" name="itemId" value={item.id} />
              <input type="hidden" name="next" value={next} />
              <Button type="submit" variant="secondary">
                <RotateCcw aria-hidden="true" />
                Restore item
              </Button>
            </form>
          ) : null}
          {mayDeleteItem ? (
            <form action={deleteSoldItemAction}>
              <input type="hidden" name="itemId" value={item.id} />
              <input type="hidden" name="next" value={`/sales/${item.estateSaleId}`} />
              <ConfirmButton
                type="submit"
                variant="outline"
                className="border-2 border-destructive px-3.5 text-destructive"
                confirmMessage={`Permanently delete "${itemLabel(item)}"? This cannot be undone.`}
              >
                <Trash2 aria-hidden="true" />
                Delete item permanently
              </ConfirmButton>
            </form>
          ) : null}
        </div>
      </div>

      <div className="pb-safe sticky bottom-0 -mx-4 mt-6 border-t border-border bg-card/95 px-4 py-3 backdrop-blur-md md:-mx-6 md:px-6">
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          <Button
            type="submit"
            form="edit-item-form"
            size="xl"
            variant="accent"
            className="flex-1"
          >
            <Save aria-hidden="true" />
            Save item
          </Button>
          <Button asChild variant="outline" size="xl">
            <Link href={next}>Cancel</Link>
          </Button>
        </div>
      </div>
    </AppShell>
  );
}
