import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { canAccessSale } from "@/lib/permissions";
import { AppShell } from "@/components/app-shell";
import { SaleContextHeader } from "@/components/sale-context-header";
import { ErrorMessage } from "@/components/error-message";
import { BatchEntryForm } from "@/components/batch-entry-form";

export const metadata: Metadata = { title: "Batch entry" };

export default async function BatchEntryPage({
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

  const sale = await prisma.estateSale.findUnique({
    where: { id: saleId },
    include: {
      assignedTeam: true,
      reportGroups: {
        where: { isActive: true },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }]
      }
    }
  });

  if (!sale) {
    notFound();
  }

  if (!canAccessSale(user, sale)) {
    redirect(`/sales/${sale.id}?error=permission`);
  }

  const paramsValue = (await searchParams) ?? {};

  return (
    <AppShell user={user} focus>
      <SaleContextHeader sale={sale} active="batch" />

      <div className="mb-4">
        <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
          Paper-note batch entry
        </p>
        <h1 className="font-display text-2xl font-extrabold tracking-tight">
          Enter the handwritten sheet
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Add several sold items at once. Only complete items will be saved.
        </p>
      </div>

      {paramsValue.error === "group" ? (
        <ErrorMessage>
          Choose an active report group before saving these items.
        </ErrorMessage>
      ) : null}

      {paramsValue.error === "price" ? (
        <ErrorMessage>
          Prices must be a number, like 12.50. No items were saved.
        </ErrorMessage>
      ) : null}

      {paramsValue.error === "quantity" ? (
        <ErrorMessage>
          Quantity must be a whole number of at least 1. No items were saved.
        </ErrorMessage>
      ) : null}

      <BatchEntryForm saleId={sale.id} reportGroups={sale.reportGroups} />
    </AppShell>
  );
}
