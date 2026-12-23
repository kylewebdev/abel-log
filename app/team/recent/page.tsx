import { Fragment } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Archive, Edit3, RotateCcw, Trash2 } from "lucide-react";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import {
  archiveSoldItemAction,
  deleteSoldItemAction,
  restoreSoldItemAction
} from "@/lib/actions";
import { canDeleteItem, canManageItem } from "@/lib/permissions";
import { centsToDollars, itemLabel, itemTotalCents, saleTitle, shortDate } from "@/lib/format";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConfirmButton } from "@/components/confirm-button";
import { ItemNotice } from "@/components/item-notice";
import { ReportGroupBadge } from "@/components/report-group-badge";
import { readItemNotice } from "@/lib/item-notice";

export const metadata: Metadata = { title: "Recent entries" };

export default async function TeamRecentPage({
  searchParams
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const notice = readItemNotice((await searchParams) ?? {});
  const isManager = user.role === Role.MANAGEMENT;
  const items = await prisma.soldItem.findMany({
    where: isManager
      ? {}
      : {
          submittedTeamId: user.teamId ?? -1
        },
    include: {
      estateSale: true,
      reportGroup: true
    },
    orderBy: {
      createdAt: "desc"
    },
    take: 60
  });

  const noticeInList = items.some((item) => item.id === notice?.position);

  return (
    <AppShell user={user}>
      <div className="mb-5">
        <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
          Recent entries
        </p>
        <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
          {isManager ? "All recent entries" : `${user.team?.name ?? "Your team"} entries`}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isManager
            ? "Edit, archive, restore, or delete recently submitted rows across sales."
            : "Edit, archive, or delete your team's entries while the sale remains assigned to your team. Archived rows stay for context."}
        </p>
      </div>

      {notice && !noticeInList ? (
        <div className="mb-4">
          <ItemNotice key={notice.key} message={notice.message} />
        </div>
      ) : null}

      {items.length === 0 ? (
        <p className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          No entries yet.
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((item, index) => {
            const canManage = canManageItem(user, item);
            const canEdit = canManage && (isManager || !item.isArchived);
            const canDelete = canDeleteItem(user, item);

            return (
              <Fragment key={item.id}>
                {notice?.position === item.id ? (
                  <li>
                    <ItemNotice key={notice.key} message={notice.message} />
                  </li>
                ) : null}
                <li
                  className={`rounded-md border border-border p-3 shadow-sm ${
                    item.isArchived ? "text-muted-foreground" : "bg-card"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold leading-snug">
                        {itemLabel(item)}
                      </div>
                      <Link
                        href={`/sales/${item.estateSaleId}`}
                        className={`focus-ring mt-0.5 block truncate rounded-sm text-xs font-semibold hover:underline ${
                          item.isArchived ? "" : "text-accent"
                        }`}
                      >
                        {saleTitle(item.estateSale)}
                      </Link>
                      <div className="text-xs text-muted-foreground">
                        Added {shortDate(item.createdAt)}
                      </div>
                      {item.reportGroup ? (
                        <ReportGroupBadge group={item.reportGroup} className="mt-1" />
                      ) : null}
                    </div>
                    <div className="price shrink-0 text-lg font-bold">
                      {centsToDollars(itemTotalCents(item))}
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.isArchived ? <Badge variant="muted">Archived</Badge> : null}
                    </div>

                    {canManage ? (
                      <div className="ml-auto flex items-center gap-1.5">
                        {canEdit ? (
                          <Button asChild variant="outline" size="sm">
                            <Link
                              href={`/items/${item.id}/edit?next=/team/recent`}
                              aria-label={`Edit ${itemLabel(item)}`}
                            >
                              <Edit3 aria-hidden="true" />
                              Edit
                            </Link>
                          </Button>
                        ) : null}
                        {!item.isArchived ? (
                          <form action={archiveSoldItemAction}>
                            <input type="hidden" name="itemId" value={item.id} />
                            <input type="hidden" name="next" value="/team/recent" />
                            <Button
                              type="submit"
                              variant="ghost"
                              size="sm"
                              aria-label={`Archive ${itemLabel(item)}`}
                            >
                              <Archive aria-hidden="true" />
                              Archive
                            </Button>
                          </form>
                        ) : isManager ? (
                          <form action={restoreSoldItemAction}>
                            <input type="hidden" name="itemId" value={item.id} />
                            <input type="hidden" name="next" value="/team/recent" />
                            <Button
                              type="submit"
                              variant="ghost"
                              size="sm"
                              aria-label={`Restore ${itemLabel(item)}`}
                            >
                              <RotateCcw aria-hidden="true" />
                              Restore
                            </Button>
                          </form>
                        ) : null}
                        {canDelete ? (
                          <form action={deleteSoldItemAction}>
                            <input type="hidden" name="itemId" value={item.id} />
                            <input type="hidden" name="next" value="/team/recent" />
                            <input
                              type="hidden"
                              name="noticeAt"
                              value={(items[index + 1] ?? items[index - 1])?.id ?? ""}
                            />
                            <ConfirmButton
                              type="submit"
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              aria-label={`Delete ${itemLabel(item)}`}
                              confirmMessage={`Permanently delete "${itemLabel(item)}"? This cannot be undone.`}
                            >
                              <Trash2 aria-hidden="true" />
                              Delete
                            </ConfirmButton>
                          </form>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </li>
              </Fragment>
            );
          })}
        </ul>
      )}
    </AppShell>
  );
}
