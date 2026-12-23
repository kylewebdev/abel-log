"use server";

import {
  EntrySource,
  Prisma,
  Role,
  SaleStatus
} from "@prisma/client";
import { AuthError } from "next-auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { batchRowStatus } from "@/lib/batch-rows";
import {
  dollarsToCents,
  normalizeAddress,
  optionalString,
  parseDateInput,
  parseQuantity
} from "@/lib/format";
import {
  PRICE_ERROR,
  QUANTITY_ERROR,
  THRESHOLD_ERROR,
  type FormError
} from "@/lib/form-error";
import { requireManagement, requireUser } from "@/lib/auth";
import {
  canAccessSale,
  canDeleteItem,
  canManageItem
} from "@/lib/permissions";
import {
  isReportGroupColor,
  reportGroupColor
} from "@/lib/report-groups";
import {
  saleListArchiveResultPath,
  shouldIncludeArchivedSales
} from "@/lib/sale-list";
import { itemNoticePath } from "@/lib/item-notice";
import { deleteEstateSaleRecords } from "@/lib/estate-sale-deletion";
import { hashPassword, verifyPassword } from "@/lib/password";
import { newPasswordProblem } from "@/lib/password-rules";
import { signIn, signOut } from "@/auth";

const DEFAULT_REDIRECT = "/sales";
const LOGIN_ERROR = "Enter a valid username and password.";

function formId(value: FormDataEntryValue | null) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function recordActivity({
  actorUserId,
  actorTeamId,
  entityType,
  entityId,
  action,
  before,
  after
}: {
  actorUserId: number;
  actorTeamId: number | null;
  entityType: string;
  entityId: number;
  action: string;
  before?: unknown;
  after?: unknown;
}) {
  await prisma.activityLog.create({
    data: {
      actorUserId,
      actorTeamId,
      entityType,
      entityId,
      action,
      beforeJson: before ? JSON.stringify(before) : null,
      afterJson: after ? JSON.stringify(after) : null
    }
  });
}

export async function loginAction(
  _previous: FormError | null,
  formData: FormData
): Promise<FormError | null> {
  const username = optionalString(formData.get("username"))?.toLowerCase();
  const password = optionalString(formData.get("password"));

  if (!username || !password) {
    return { field: "password", message: LOGIN_ERROR };
  }

  try {
    await signIn("credentials", {
      username,
      password,
      redirectTo: DEFAULT_REDIRECT
    });
  } catch (error) {
    // A failed credential check throws AuthError; a successful sign-in throws
    // the NEXT_REDIRECT control-flow error, which must be allowed to bubble.
    if (error instanceof AuthError) {
      return { field: "password", message: LOGIN_ERROR };
    }
    throw error;
  }
  return null;
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}

/** Returns an error message to show, or redirects once the password changes. */
export async function changePasswordAction(
  _previous: string | null,
  formData: FormData
): Promise<string | null> {
  const user = await requireUser();
  // Trimmed the same way as the login form, so what is saved can be typed back.
  const current = optionalString(formData.get("currentPassword"));
  const next = optionalString(formData.get("newPassword")) ?? "";
  const confirmation = optionalString(formData.get("confirmPassword")) ?? "";

  if (!current || !(await verifyPassword(current, user.passwordHash))) {
    return "The current password is not right.";
  }

  const problem = newPasswordProblem({ current, next, confirmation });
  if (problem) {
    return problem;
  }

  // Matching the old hash stops two people on one login overwriting each other.
  const changed = await prisma.user.updateMany({
    where: { id: user.id, passwordHash: user.passwordHash },
    data: { passwordHash: await hashPassword(next) }
  });
  if (changed.count !== 1) {
    return "Someone else just changed this password. Log in again with the new one.";
  }

  await recordActivity({
    actorUserId: user.id,
    actorTeamId: user.teamId,
    entityType: "user",
    entityId: user.id,
    action: "change_password"
  });

  // Sign this device back in; every other session is now out of date.
  await signIn("credentials", {
    username: user.username,
    password: next,
    redirectTo: "/account?passwordChanged=1"
  });
  return null;
}

export async function createEstateSaleAction(
  _previous: FormError | null,
  formData: FormData
): Promise<FormError | null> {
  const user = await requireUser();
  const address = optionalString(formData.get("address"));

  if (!address) {
    return {
      field: "address",
      message: "An address is required to create a sale."
    };
  }

  const startDate = parseDateInput(formData.get("startDate"));
  if (!startDate) {
    return {
      field: "startDate",
      message: "A valid start date is required to create a sale."
    };
  }

  const assignedTeamId =
    user.role === Role.TEAM
      ? user.teamId
      : formId(formData.get("assignedTeamId"));

  const teamError = {
    field: "assignedTeamId",
    message:
      user.role === Role.MANAGEMENT
        ? "Choose an active team to create a sale."
        : "This team account is not assigned to an active team."
  };

  if (!assignedTeamId) {
    return teamError;
  }

  const assignedTeam = await prisma.team.findFirst({
    where: { id: assignedTeamId, isActive: true },
    select: { id: true }
  });

  if (!assignedTeam) {
    return teamError;
  }

  // Left blank, the threshold falls back to the default.
  const reportThresholdCents = optionalString(formData.get("reportThreshold"))
    ? dollarsToCents(formData.get("reportThreshold"))
    : 2500;
  if (reportThresholdCents === null) {
    return { field: "reportThreshold", message: THRESHOLD_ERROR };
  }

  const normalizedAddress = normalizeAddress(address);
  const googlePlaceId = optionalString(formData.get("googlePlaceId"));

  const duplicate = await prisma.estateSale.findFirst({
    where: {
      status: SaleStatus.ACTIVE,
      OR: [
        { normalizedAddress },
        ...(googlePlaceId ? [{ googlePlaceId }] : [])
      ]
    },
    select: {
      id: true
    }
  });

  if (duplicate) {
    redirect(`/sales/${duplicate.id}?duplicate=1`);
  }

  const sale = await prisma.estateSale.create({
    data: {
      addressRaw: address,
      formattedAddress: address,
      normalizedAddress,
      saleName: optionalString(formData.get("saleName")),
      clientName: optionalString(formData.get("clientName")),
      notes: optionalString(formData.get("notes")),
      status: SaleStatus.ACTIVE,
      reportThresholdCents,
      startDate,
      endDate: parseDateInput(formData.get("endDate")),
      assignedTeamId,
      createdByUserId: user.id,
      createdByTeamId: user.teamId
    }
  });

  await recordActivity({
    actorUserId: user.id,
    actorTeamId: user.teamId,
    entityType: "estate_sale",
    entityId: sale.id,
    action: "create",
    after: sale
  });

  revalidatePath("/sales");
  redirect(`/sales/${sale.id}/quick-entry?created=1`);
}

export async function updateEstateSaleAction(
  _previous: FormError | null,
  formData: FormData
): Promise<FormError | null> {
  const user = await requireManagement();
  const saleId = formId(formData.get("saleId"));

  if (!saleId) {
    redirect("/sales");
  }

  const before = await prisma.estateSale.findUniqueOrThrow({
    where: { id: saleId }
  });

  const reportThresholdCents = dollarsToCents(formData.get("reportThreshold"));
  if (reportThresholdCents === null) {
    return { field: "reportThreshold", message: THRESHOLD_ERROR };
  }

  const requestedStatus = optionalString(formData.get("status"));
  const status =
    requestedStatus &&
    Object.values(SaleStatus).includes(requestedStatus as SaleStatus)
      ? (requestedStatus as SaleStatus)
      : before.status;

  const after = await prisma.estateSale.update({
    where: { id: saleId },
    data: {
      saleName: optionalString(formData.get("saleName")),
      clientName: optionalString(formData.get("clientName")),
      notes: optionalString(formData.get("notes")),
      reportThresholdCents,
      startDate: parseDateInput(formData.get("startDate")),
      endDate: parseDateInput(formData.get("endDate")),
      assignedTeamId: formId(formData.get("assignedTeamId")),
      status,
      archivedAt:
        status === SaleStatus.ARCHIVED ? before.archivedAt ?? new Date() : null
    }
  });

  await recordActivity({
    actorUserId: user.id,
    actorTeamId: user.teamId,
    entityType: "estate_sale",
    entityId: saleId,
    action: "update",
    before,
    after
  });

  revalidatePath("/sales");
  revalidatePath(`/sales/${saleId}`);
  redirect(`/sales/${saleId}?updated=1`);
}

function revalidateSaleGroupPaths(saleId: number) {
  revalidatePath(`/sales/${saleId}`);
  revalidatePath(`/sales/${saleId}/quick-entry`);
  revalidatePath(`/sales/${saleId}/batch`);
  revalidatePath(`/sales/${saleId}/report`);
}

export async function createReportGroupAction(formData: FormData) {
  const user = await requireManagement();
  const saleId = formId(formData.get("saleId"));
  const color = optionalString(formData.get("color"));
  const requestedName = optionalString(formData.get("name"));

  if (!saleId || !color || !isReportGroupColor(color)) {
    redirect(saleId ? `/sales/${saleId}?view=details&error=group` : "/sales");
  }

  const sale = await prisma.estateSale.findUnique({
    where: { id: saleId },
    select: { id: true }
  });

  if (!sale) {
    redirect("/sales");
  }

  const name = requestedName ?? reportGroupColor(color).label;
  if (name.length > 40) {
    redirect(`/sales/${saleId}?view=details&error=groupName`);
  }

  const before = await prisma.reportGroup.findUnique({
    where: {
      estateSaleId_color: {
        estateSaleId: saleId,
        color
      }
    }
  });

  const after = await prisma.reportGroup.upsert({
    where: {
      estateSaleId_color: {
        estateSaleId: saleId,
        color
      }
    },
    update: {
      name,
      isActive: true
    },
    create: {
      estateSaleId: saleId,
      name,
      color
    }
  });

  await recordActivity({
    actorUserId: user.id,
    actorTeamId: user.teamId,
    entityType: "report_group",
    entityId: after.id,
    action: before ? "reactivate" : "create",
    before: before ?? undefined,
    after
  });

  revalidateSaleGroupPaths(saleId);
  redirect(`/sales/${saleId}?view=details&groupSaved=1`);
}

export async function updateReportGroupAction(formData: FormData) {
  const user = await requireManagement();
  const groupId = formId(formData.get("reportGroupId"));
  const name = optionalString(formData.get("name"));

  if (!groupId || !name || name.length > 40) {
    redirect("/sales");
  }

  const before = await prisma.reportGroup.findUnique({
    where: { id: groupId }
  });

  if (!before) {
    redirect("/sales");
  }

  const after = await prisma.reportGroup.update({
    where: { id: groupId },
    data: { name }
  });

  await recordActivity({
    actorUserId: user.id,
    actorTeamId: user.teamId,
    entityType: "report_group",
    entityId: groupId,
    action: "update",
    before,
    after
  });

  revalidateSaleGroupPaths(before.estateSaleId);
  redirect(`/sales/${before.estateSaleId}?view=details&groupUpdated=1`);
}

export async function toggleReportGroupAction(formData: FormData) {
  const user = await requireManagement();
  const groupId = formId(formData.get("reportGroupId"));

  if (!groupId) {
    redirect("/sales");
  }

  const before = await prisma.reportGroup.findUnique({
    where: { id: groupId }
  });

  if (!before) {
    redirect("/sales");
  }

  const after = await prisma.reportGroup.update({
    where: { id: groupId },
    data: { isActive: !before.isActive }
  });

  await recordActivity({
    actorUserId: user.id,
    actorTeamId: user.teamId,
    entityType: "report_group",
    entityId: groupId,
    action: after.isActive ? "reactivate" : "deactivate",
    before,
    after
  });

  revalidateSaleGroupPaths(before.estateSaleId);
  redirect(
    `/sales/${before.estateSaleId}?view=details&${
      after.isActive ? "groupActivated" : "groupDeactivated"
    }=1`
  );
}

export async function archiveEstateSaleAction(formData: FormData) {
  const user = await requireManagement();
  const saleId = formId(formData.get("saleId"));
  const returnToSales = formData.get("returnTo") === "sales";
  const includeArchived = shouldIncludeArchivedSales(
    formData.get("includeArchived")
  );

  if (!saleId) {
    redirect("/sales");
  }

  const before = await prisma.estateSale.findUnique({ where: { id: saleId } });

  if (!before) {
    redirect("/sales");
  }

  const archiving = before.status !== SaleStatus.ARCHIVED;

  const after = await prisma.estateSale.update({
    where: { id: saleId },
    data: {
      status: archiving ? SaleStatus.ARCHIVED : SaleStatus.ACTIVE,
      archivedAt: archiving ? new Date() : null
    }
  });

  await recordActivity({
    actorUserId: user.id,
    actorTeamId: user.teamId,
    entityType: "estate_sale",
    entityId: saleId,
    action: archiving ? "archive" : "restore",
    before,
    after
  });

  revalidatePath("/sales");
  revalidatePath(`/sales/${saleId}`);
  const result = archiving ? "archived" : "restored";
  redirect(
    returnToSales
      ? saleListArchiveResultPath({ includeArchived, result })
      : `/sales/${saleId}?${result}=1`
  );
}

export async function deleteEstateSaleAction(formData: FormData) {
  const user = await requireManagement();
  const saleId = formId(formData.get("saleId"));

  if (!saleId) {
    redirect("/sales");
  }

  const before = await prisma.estateSale.findUnique({ where: { id: saleId } });

  if (!before) {
    redirect("/sales");
  }

  await prisma.$transaction((transaction) =>
    deleteEstateSaleRecords(transaction, saleId)
  );

  await recordActivity({
    actorUserId: user.id,
    actorTeamId: user.teamId,
    entityType: "estate_sale",
    entityId: saleId,
    action: "delete",
    before
  });

  revalidatePath("/sales");
  redirect("/sales?deleted=1");
}

async function requireSaleItemAccess({
  user,
  saleId
}: {
  user: Awaited<ReturnType<typeof requireUser>>;
  saleId: number;
}) {
  const sale = await prisma.estateSale.findUniqueOrThrow({
    where: { id: saleId },
    select: { assignedTeamId: true }
  });

  if (!canAccessSale(user, sale)) {
    redirect(`/sales/${saleId}?error=permission`);
  }

  return sale;
}

async function reportGroupForNewItems({
  saleId,
  value,
  entryPath
}: {
  saleId: number;
  value: FormDataEntryValue | null;
  entryPath: "quick-entry" | "batch";
}): Promise<
  { reportGroupId: number | null; error?: undefined } | { error: FormError }
> {
  const reportGroupId = formId(value);

  if (reportGroupId) {
    const group = await prisma.reportGroup.findFirst({
      where: {
        id: reportGroupId,
        estateSaleId: saleId,
        isActive: true
      },
      select: { id: true }
    });

    if (group) {
      return { reportGroupId: group.id };
    }
  }

  const activeGroupCount = await prisma.reportGroup.count({
    where: {
      estateSaleId: saleId,
      isActive: true
    }
  });

  if (activeGroupCount > 0) {
    // Send back the current groups; they changed since this page was opened.
    revalidatePath(`/sales/${saleId}/${entryPath}`);
    return {
      error: {
        field: "reportGroupId",
        message: "Choose an active report group, then save again."
      }
    };
  }

  return { reportGroupId: null };
}

export async function createSoldItemAction(
  _previous: FormError | null,
  formData: FormData
): Promise<FormError | null> {
  const user = await requireUser();
  const saleId = formId(formData.get("saleId"));
  const description = optionalString(formData.get("description"));
  const priceCents = dollarsToCents(formData.get("price"));
  const quantity = parseQuantity(formData.get("quantity"));

  if (!saleId) {
    redirect("/sales");
  }
  if (!description) {
    return { field: "description", message: "Add a description." };
  }
  if (quantity === null) {
    return { field: "quantity", message: QUANTITY_ERROR };
  }
  if (priceCents === null) {
    return { field: "price", message: PRICE_ERROR };
  }

  await requireSaleItemAccess({ user, saleId });
  const group = await reportGroupForNewItems({
    saleId,
    value: formData.get("reportGroupId"),
    entryPath: "quick-entry"
  });
  if (group.error) {
    return group.error;
  }
  const { reportGroupId } = group;

  const source =
    optionalString(formData.get("entrySource")) === "PAPER"
      ? EntrySource.PAPER
      : user.role === Role.MANAGEMENT
        ? EntrySource.MANAGEMENT
        : EntrySource.LIVE_APP;

  const item = await prisma.soldItem.create({
    data: {
      estateSaleId: saleId,
      submittedTeamId: user.role === Role.TEAM ? user.teamId : null,
      createdByUserId: user.id,
      reportGroupId,
      itemDescription: description,
      quantity,
      finalSoldPriceCents: priceCents,
      entrySource: source,
      soldDate: new Date()
    }
  });

  await recordActivity({
    actorUserId: user.id,
    actorTeamId: user.teamId,
    entityType: "sold_item",
    entityId: item.id,
    action: "create",
    after: item
  });

  revalidatePath(`/sales/${saleId}`);
  revalidatePath(`/sales/${saleId}/report`);
  revalidatePath("/team/recent");

  const intent = optionalString(formData.get("intent"));
  if (intent === "save") {
    redirect(`/sales/${saleId}?saved=1`);
  }

  // The new id gives the entry page a fresh, empty form for the next item.
  redirect(`/sales/${saleId}/quick-entry?saved=${item.id}`);
}

export async function createBatchItemsAction(
  _previous: FormError | null,
  formData: FormData
): Promise<FormError | null> {
  const user = await requireUser();
  const saleId = formId(formData.get("saleId"));

  if (!saleId) {
    redirect("/sales");
  }

  await requireSaleItemAccess({ user, saleId });
  const group = await reportGroupForNewItems({
    saleId,
    value: formData.get("reportGroupId"),
    entryPath: "batch"
  });
  if (group.error) {
    return group.error;
  }
  const { reportGroupId } = group;

  const descriptions = formData.getAll("description[]");
  const prices = formData.getAll("price[]");
  const quantities = formData.getAll("quantity[]");

  const validRows: Prisma.SoldItemCreateManyInput[] = [];
  for (const [index, rawDescription] of descriptions.entries()) {
    const description = optionalString(rawDescription);
    const price = optionalString(prices[index] ?? null);
    const rawQuantity = quantities[index] ?? null;
    const status = batchRowStatus({
      description: description ?? "",
      price: price ?? "",
      quantity: typeof rawQuantity === "string" ? rawQuantity : null
    });

    if (status === "invalidPrice") {
      return { message: `${PRICE_ERROR} No items were saved.` };
    }
    if (status === "invalidQuantity") {
      return { message: `${QUANTITY_ERROR} No items were saved.` };
    }

    const priceCents = dollarsToCents(price);
    const quantity = parseQuantity(rawQuantity);
    if (!description || priceCents === null || quantity === null) {
      continue;
    }

    validRows.push({
      estateSaleId: saleId,
      submittedTeamId: user.role === Role.TEAM ? user.teamId : null,
      createdByUserId: user.id,
      reportGroupId,
      itemDescription: description,
      quantity,
      finalSoldPriceCents: priceCents,
      entrySource: EntrySource.PAPER,
      soldDate: new Date()
    });
  }

  if (validRows.length > 0) {
    await prisma.soldItem.createMany({
      data: validRows
    });

    await recordActivity({
      actorUserId: user.id,
      actorTeamId: user.teamId,
      entityType: "estate_sale",
      entityId: saleId,
      action: "batch_create_items",
      after: { count: validRows.length }
    });
  }

  revalidatePath(`/sales/${saleId}`);
  revalidatePath(`/sales/${saleId}/report`);
  revalidatePath("/team/recent");
  redirect(`/sales/${saleId}?batchSaved=${validRows.length}`);
}

export async function updateSoldItemAction(
  _previous: FormError | null,
  formData: FormData
): Promise<FormError | null> {
  const user = await requireUser();
  const itemId = formId(formData.get("itemId"));

  if (!itemId) {
    redirect(DEFAULT_REDIRECT);
  }

  const before = await prisma.soldItem.findUniqueOrThrow({
    where: { id: itemId },
    include: {
      estateSale: {
        select: { assignedTeamId: true }
      }
    }
  });

  if (!canManageItem(user, before) || (user.role === Role.TEAM && before.isArchived)) {
    redirect(`/sales/${before.estateSaleId}?error=permission`);
  }

  const description = optionalString(formData.get("description"));
  const priceCents = dollarsToCents(formData.get("price"));
  const requestedReportGroupId = formId(formData.get("reportGroupId"));
  const quantity = formData.has("quantity")
    ? parseQuantity(formData.get("quantity"))
    : before.quantity;

  if (!description) {
    return { field: "description", message: "Add a description." };
  }
  if (quantity === null) {
    return { field: "quantity", message: QUANTITY_ERROR };
  }
  if (priceCents === null) {
    return { field: "price", message: PRICE_ERROR };
  }

  const reportGroupId = requestedReportGroupId
    ? (
        await prisma.reportGroup.findFirst({
          where: {
            id: requestedReportGroupId,
            estateSaleId: before.estateSaleId
          },
          select: { id: true }
        })
      )?.id ?? null
    : null;

  if (requestedReportGroupId && !reportGroupId) {
    return {
      field: "reportGroupId",
      message: "Choose a report group that belongs to this sale."
    };
  }

  const after = await prisma.soldItem.update({
    where: { id: itemId },
    data: {
      itemDescription: description,
      quantity,
      finalSoldPriceCents: priceCents,
      reportGroupId
    }
  });

  await recordActivity({
    actorUserId: user.id,
    actorTeamId: user.teamId,
    entityType: "sold_item",
    entityId: itemId,
    action: "update",
    before,
    after
  });

  revalidatePath(`/sales/${before.estateSaleId}`);
  revalidatePath(`/sales/${before.estateSaleId}/report`);
  revalidatePath("/team/recent");

  const next = optionalString(formData.get("next")) ?? `/sales/${before.estateSaleId}`;
  redirect(itemNoticePath(next, { kind: "itemUpdated", itemId, position: itemId }));
}

export async function archiveSoldItemAction(formData: FormData) {
  const user = await requireUser();
  const itemId = formId(formData.get("itemId"));
  const next = optionalString(formData.get("next")) ?? DEFAULT_REDIRECT;

  if (!itemId) {
    redirect(next);
  }

  const before = await prisma.soldItem.findUniqueOrThrow({
    where: { id: itemId },
    include: {
      estateSale: {
        select: { assignedTeamId: true }
      }
    }
  });

  if (!canManageItem(user, before)) {
    redirect(`/sales/${before.estateSaleId}?error=permission`);
  }

  const after = await prisma.soldItem.update({
    where: { id: itemId },
    data: {
      isArchived: true,
      archivedAt: new Date(),
      archivedByUserId: user.id,
      archiveReason: optionalString(formData.get("archiveReason"))
    }
  });

  await recordActivity({
    actorUserId: user.id,
    actorTeamId: user.teamId,
    entityType: "sold_item",
    entityId: itemId,
    action: "archive",
    before,
    after
  });

  revalidatePath(`/sales/${before.estateSaleId}`);
  revalidatePath(`/sales/${before.estateSaleId}/report`);
  revalidatePath("/team/recent");
  redirect(itemNoticePath(next, { kind: "itemArchived", itemId, position: itemId }));
}

export async function restoreSoldItemAction(formData: FormData) {
  const user = await requireManagement();
  const itemId = formId(formData.get("itemId"));
  const next = optionalString(formData.get("next")) ?? "/team/recent";

  if (!itemId) {
    redirect(next);
  }

  const before = await prisma.soldItem.findUniqueOrThrow({
    where: { id: itemId }
  });
  const after = await prisma.soldItem.update({
    where: { id: itemId },
    data: {
      isArchived: false,
      archivedAt: null,
      archivedByUserId: null,
      archiveReason: null
    }
  });

  await recordActivity({
    actorUserId: user.id,
    actorTeamId: user.teamId,
    entityType: "sold_item",
    entityId: itemId,
    action: "restore",
    before,
    after
  });

  revalidatePath(`/sales/${before.estateSaleId}`);
  revalidatePath(`/sales/${before.estateSaleId}/report`);
  revalidatePath("/team/recent");
  redirect(itemNoticePath(next, { kind: "itemRestored", itemId, position: itemId }));
}

export async function deleteSoldItemAction(formData: FormData) {
  const user = await requireUser();
  const itemId = formId(formData.get("itemId"));
  const next = optionalString(formData.get("next")) ?? DEFAULT_REDIRECT;

  if (!itemId) {
    redirect(next);
  }

  const before = await prisma.soldItem.findUniqueOrThrow({
    where: { id: itemId },
    include: {
      estateSale: {
        select: { assignedTeamId: true }
      }
    }
  });

  if (!canDeleteItem(user, before)) {
    redirect(`/sales/${before.estateSaleId}?error=permission`);
  }

  await prisma.soldItem.delete({ where: { id: itemId } });

  await recordActivity({
    actorUserId: user.id,
    actorTeamId: user.teamId,
    entityType: "sold_item",
    entityId: itemId,
    action: "delete",
    before
  });

  revalidatePath(`/sales/${before.estateSaleId}`);
  revalidatePath(`/sales/${before.estateSaleId}/report`);
  revalidatePath("/team/recent");
  redirect(
    itemNoticePath(next, {
      kind: "itemDeleted",
      itemId,
      position: formId(formData.get("noticeAt"))
    })
  );
}

export async function quickArchiveOwnItemAction(formData: FormData) {
  await archiveSoldItemAction(formData);
}
