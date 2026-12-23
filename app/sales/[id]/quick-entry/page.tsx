import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Plus, History } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { canAccessSale } from "@/lib/permissions";
import { createSoldItemAction } from "@/lib/actions";
import { centsToDollars, itemLabel, itemTotalCents, saleTitle } from "@/lib/format";
import { AppShell } from "@/components/app-shell";
import { SaleContextHeader } from "@/components/sale-context-header";
import { StatusMessage } from "@/components/status-message";
import { ReportGroupBadge } from "@/components/report-group-badge";
import { ReportGroupPicker } from "@/components/report-group-picker";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/submit-button";
import { SingleItemPriceFields } from "@/components/item-price-fields";
import { Input } from "@/components/ui/input";
import { ErrorMessage } from "@/components/error-message";
import { Label } from "@/components/ui/label";

export const metadata: Metadata = { title: "Quick entry" };

export default async function QuickEntryPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const saleId = Number(id);

  if (!Number.isInteger(saleId)) {
    notFound();
  }

  const [sale, recentItems] = await Promise.all([
    prisma.estateSale.findUnique({
      where: { id: saleId },
      include: {
        assignedTeam: true,
        reportGroups: {
          where: { isActive: true },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }]
        }
      }
    }),
    prisma.soldItem.findMany({
      where: {
        estateSaleId: saleId
      },
      orderBy: { createdAt: "desc" },
      include: { reportGroup: true },
      take: 6
    })
  ]);

  if (!sale) {
    notFound();
  }

  if (!canAccessSale(user, sale)) {
    redirect(`/sales/${sale.id}?error=permission`);
  }

  const paramsValue = (await searchParams) ?? {};
  const justSaved = Boolean(paramsValue.saved);

  return (
    <AppShell user={user} focus>
      <h1 className="sr-only">Add sold items to {saleTitle(sale)}</h1>
      <SaleContextHeader sale={sale} active="quick" />
      <StatusMessage params={paramsValue} />

      {paramsValue.error === "missing" ? (
        <ErrorMessage>
          Add a description and a final sold price.
        </ErrorMessage>
      ) : null}
      {paramsValue.error === "group" ? (
        <ErrorMessage>
          Choose an active report group before saving this item.
        </ErrorMessage>
      ) : null}
      {paramsValue.error === "quantity" ? (
        <ErrorMessage>
          Quantity must be a whole number of at least 1.
        </ErrorMessage>
      ) : null}

      <form action={createSoldItemAction}>
        <input type="hidden" name="saleId" value={sale.id} />

        <div className="space-y-4">
          <ReportGroupPicker saleId={sale.id} groups={sale.reportGroups} />

          <div className="space-y-1.5">
            <Label htmlFor="description">Item or bundle sold</Label>
            <Input
              id="description"
              name="description"
              placeholder="Bundle of garden tools"
              className="h-14 text-lg font-semibold"
              required
              autoFocus
              autoComplete="off"
            />
          </div>

          {/* Reset the controlled inputs after Save + add another creates an item. */}
          <SingleItemPriceFields key={recentItems[0]?.id ?? "new"} />
          <p className="text-xs text-muted-foreground">
            Reports include item totals of {centsToDollars(sale.reportThresholdCents)} and up by default.
          </p>

        </div>

        {/* Sticky thumb-zone action bar — the repeated checkout action lives here. */}
        <div data-sticky-bar="bottom" className="pb-safe sticky bottom-0 -mx-4 mt-6 border-t border-border bg-card/95 px-4 py-3 backdrop-blur-md md:-mx-6 md:px-6">
          <div className="mx-auto max-w-6xl space-y-2">
            <SubmitButton
              pendingLabel="Saving…"
              name="intent"
              value="add-another"
              variant="accent"
              size="xl"
              className="w-full"
            >
              <Plus aria-hidden="true" />
              Save + add another
            </SubmitButton>
            <div className="fit-row gap-2">
              <SubmitButton name="intent" value="save" variant="outline" size="lg">
                Save &amp; close
              </SubmitButton>
              <Button asChild variant="ghost" size="lg">
                <Link href={`/sales/${sale.id}`}>Cancel</Link>
              </Button>
            </div>
          </div>
        </div>
      </form>

      <section className="mt-6" aria-labelledby="recently-logged-heading">
        <h2
          id="recently-logged-heading"
          className="mb-2 flex items-center gap-2 font-sans text-sm font-bold tracking-normal text-muted-foreground"
        >
          <History className="size-4" aria-hidden="true" />
          Recently logged
        </h2>
        {recentItems.length === 0 ? (
          <p className="rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground">
            Nothing logged yet. Your saved items will appear here.
          </p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
            {recentItems.map((item, index) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 px-3.5 py-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-semibold">
                      {itemLabel(item)}
                    </span>
                    {justSaved && index === 0 ? (
                      <span className="stamp shrink-0 animate-stamp-in rounded border border-success/40 px-1.5 py-0.5 text-[0.6rem] text-success">
                        Just added
                      </span>
                    ) : null}
                  </div>
                  <ReportGroupBadge
                    group={item.reportGroup}
                    showUnassigned={sale.reportGroups.length > 0}
                    className="mt-1"
                  />
                </div>
                <span className="price shrink-0 text-lg font-bold">
                  {centsToDollars(itemTotalCents(item))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
