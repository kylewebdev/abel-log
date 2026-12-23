import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { canAccessSale } from "@/lib/permissions";
import { centsToDollars, centsToShortDollars, itemLabel, itemTotalCents, saleTitle, shortDate, shortPacificDate } from "@/lib/format";
import { AppShell } from "@/components/app-shell";
import { SaleContextHeader } from "@/components/sale-context-header";
import { PrintButton } from "@/components/print-button";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ReportGroupBadge } from "@/components/report-group-badge";
import { resolveReportGroupFilter } from "@/lib/report-groups";
import { buildSaleReport } from "@/lib/sale-report";

export const metadata: Metadata = { title: "Sale report" };

export default async function SaleReportPage({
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
        orderBy: [{ createdAt: "asc" }, { id: "asc" }]
      },
      soldItems: {
        include: { reportGroup: true }
      }
    }
  });

  if (!sale) {
    notFound();
  }

  if (!canAccessSale(user, sale)) {
    redirect("/sales?error=permission");
  }

  const paramsValue = (await searchParams) ?? {};
  const includeUnderThreshold = paramsValue.include_under_threshold === "true";
  const includeArchived = paramsValue.include_archived === "true";
  const requestedGroup =
    typeof paramsValue.group === "string" ? paramsValue.group : "all";
  const groupFilter = resolveReportGroupFilter(
    requestedGroup,
    sale.reportGroups
  );
  const selectedGroup =
    typeof groupFilter === "number"
      ? sale.reportGroups.find((group) => group.id === groupFilter) ?? null
      : null;

  const { items: filteredItems, totalCents, itemCount } = buildSaleReport(sale.soldItems, {
    thresholdCents: sale.reportThresholdCents,
    includeUnderThreshold,
    includeArchived,
    groupFilter
  });

  const toggleHref = (key: string, value: boolean) => {
    const query = new URLSearchParams();
    if (key === "include_under_threshold" ? value : includeUnderThreshold) {
      query.set("include_under_threshold", "true");
    }
    if (key === "include_archived" ? value : includeArchived) {
      query.set("include_archived", "true");
    }
    if (groupFilter !== "all") {
      query.set("group", String(groupFilter));
    }
    const suffix = query.toString();
    return `/sales/${sale.id}/report${suffix ? `?${suffix}` : ""}`;
  };

  const groupHref = (group: string) => {
    const query = new URLSearchParams();
    if (includeUnderThreshold) {
      query.set("include_under_threshold", "true");
    }
    if (includeArchived) {
      query.set("include_archived", "true");
    }
    if (group !== "all") {
      query.set("group", group);
    }
    const suffix = query.toString();
    return `/sales/${sale.id}/report${suffix ? `?${suffix}` : ""}`;
  };

  const generatedOn = shortPacificDate(new Date());
  const reportGroupLabel =
    groupFilter === "unassigned"
      ? "Unassigned items"
      : selectedGroup
        ? `${selectedGroup.name} items`
        : "All report groups";

  // A sale without groups has nothing to choose between on the client's copy.
  const showReportGroup = sale.reportGroups.length > 0 || groupFilter !== "all";

  return (
    <AppShell user={user} focus>
      <h1 className="sr-only print:hidden">Report for {saleTitle(sale)}</h1>
      <SaleContextHeader sale={sale} active="report" />

      {/* Client-facing letterhead — shown only in print / PDF exports. */}
      <div className="mb-4 hidden print:block">
        <div className="mb-4">
          <p className="font-display text-base font-bold">
            Attic to Basement Estate Liquidators
          </p>
          <p className="text-sm text-muted-foreground">
            (916) 521-1077 · attictobasement.com
          </p>
        </div>
        <p className="stamp text-[0.7rem] text-muted-foreground">
          {includeUnderThreshold
            ? "all sold item totals"
            : `item totals of ${centsToDollars(sale.reportThresholdCents)} or greater`}
        </p>
        <h1 className="font-display text-2xl font-extrabold tracking-tight">
          {saleTitle(sale)}
        </h1>
        <div className="mt-1 space-y-0.5 text-sm text-muted-foreground">
          {sale.clientName ? <div>Client: {sale.clientName}</div> : null}
          {sale.startDate || sale.endDate ? (
            <div>
              Sale dates: {shortDate(sale.startDate)} – {shortDate(sale.endDate)}
            </div>
          ) : null}
          <div>Generated {generatedOn}</div>
          {showReportGroup ? <div>Report group: {reportGroupLabel}</div> : null}
        </div>
        <div className="perforated mt-3" />
      </div>

      {/* Total readout — the headline number for the client summary. */}
      <Card className="mb-4 overflow-hidden break-inside-avoid print:shadow-none">
        <CardContent className="flex flex-wrap items-end justify-between gap-4 p-4 sm:p-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
              Report total
            </p>
            <p className="price text-[min(2.25rem,12vw)] [overflow-wrap:anywhere] font-bold leading-none tracking-tight sm:text-5xl">
              {centsToDollars(totalCents)}
            </p>
            <div className={showReportGroup ? "mt-2" : "mt-2 print:hidden"}>
              {groupFilter === "unassigned" ? (
                <ReportGroupBadge group={null} showUnassigned />
              ) : selectedGroup ? (
                <ReportGroupBadge group={selectedGroup} />
              ) : (
                <Badge variant="outline">All report groups</Badge>
              )}
            </div>
          </div>
          <div className="text-sm">
            <div>
              <div className="price text-xl font-bold">
                {itemCount}
              </div>
              <div className="text-xs text-muted-foreground">items</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {sale.reportGroups.length > 0 ? (
        <div className="mb-4 rounded-lg border border-border bg-card p-3 print:hidden">
          <div className="mb-2">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
              Report group
            </p>
            <p className="text-sm text-muted-foreground">
              Choose one group to produce its separate total and printable report.
            </p>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Report group">
            <Button
              asChild
              size="sm"
              variant={groupFilter === "all" ? "secondary" : "outline"}
            >
              <Link
                href={groupHref("all")}
                aria-current={groupFilter === "all" ? "true" : undefined}
              >All items</Link>
            </Button>
            {sale.reportGroups.map((group) => (
              <Button
                key={group.id}
                asChild
                size="sm"
                variant={
                  groupFilter === group.id ? "secondary" : "outline"
                }
              >
                <Link
                  href={groupHref(String(group.id))}
                  aria-current={groupFilter === group.id ? "true" : undefined}
                >
                  <ReportGroupBadge group={group} className="border-0 bg-transparent p-0" />
                </Link>
              </Button>
            ))}
            <Button
              asChild
              size="sm"
              variant={groupFilter === "unassigned" ? "secondary" : "outline"}
            >
              <Link
                href={groupHref("unassigned")}
                aria-current={groupFilter === "unassigned" ? "true" : undefined}
              >Unassigned</Link>
            </Button>
          </div>
        </div>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex flex-wrap gap-2">
          <Button
            asChild
            size="sm"
            variant={includeUnderThreshold ? "secondary" : "outline"}
          >
            <Link
              href={toggleHref("include_under_threshold", !includeUnderThreshold)}
            >
              {includeUnderThreshold ? (
                <EyeOff aria-hidden="true" />
              ) : (
                <Eye aria-hidden="true" />
              )}
              {includeUnderThreshold ? "Hide" : "Show"} items under{" "}
              {centsToShortDollars(sale.reportThresholdCents)}
            </Link>
          </Button>
          <Button
            asChild
            size="sm"
            variant={includeArchived ? "secondary" : "outline"}
          >
            <Link href={toggleHref("include_archived", !includeArchived)}>
              {includeArchived ? "Hide archived" : "Show archived"}
            </Link>
          </Button>
        </div>
        <PrintButton />
      </div>

      {filteredItems.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center">
            <p className="font-display text-lg font-bold">No report rows</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add sold items or adjust the filters above.
            </p>
            <Button asChild variant="accent" className="mt-3">
              <Link href={`/sales/${sale.id}/quick-entry`}>Add items</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden print:overflow-visible print:shadow-none">
          <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/40 px-4 py-2.5 print:break-after-avoid-page">
            <h2 className="font-display text-base font-bold">Itemized list</h2>
            <span className="text-xs text-muted-foreground">
              Sorted by total, highest to lowest
            </span>
          </div>
          <ul className="divide-y divide-border">
            {filteredItems.map((item) => (
              <li
                key={item.id}
                className={`flex items-center justify-between gap-3 break-inside-avoid px-4 py-2.5 ${
                  item.isArchived ? "text-muted-foreground" : ""
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 break-words font-medium">
                      {itemLabel(item)}
                    </span>
                    {item.isArchived ? <Badge variant="muted" className="shrink-0">Archived</Badge> : null}
                  </div>
                  {item.quantity > 1 ? (
                    <div className="text-xs text-muted-foreground">
                      {centsToDollars(item.finalSoldPriceCents)} each × {item.quantity}
                    </div>
                  ) : null}
                  {groupFilter === "all" && sale.reportGroups.length > 0 ? (
                    <ReportGroupBadge
                      group={item.reportGroup}
                      showUnassigned
                      className="mt-1"
                    />
                  ) : null}
                </div>
                <span className="price shrink-0 font-bold">
                  {centsToDollars(itemTotalCents(item))}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </AppShell>
  );
}
