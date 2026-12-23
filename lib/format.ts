export function normalizeAddress(address: string) {
  return address
    .trim()
    .toLowerCase()
    .replace(/[#.,]/g, "")
    .replace(/\b(street)\b/g, "st")
    .replace(/\b(avenue)\b/g, "ave")
    .replace(/\b(road)\b/g, "rd")
    .replace(/\b(drive)\b/g, "dr")
    .replace(/\b(court)\b/g, "ct")
    .replace(/\s+/g, " ");
}

export function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function dollarsToCents(value: FormDataEntryValue | null) {
  if (typeof value !== "string") {
    return null;
  }

  const cleaned = value.replace(/[$,\s]/g, "");
  if (!cleaned) {
    return null;
  }

  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) {
    return null;
  }

  const cents = Math.round(parsed * 100);
  // Larger amounts do not fit the database column and would fail to save.
  return Math.abs(cents) <= 2147483647 ? cents : null;
}

export function centsToDollars(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2
  }).format(cents / 100);
}

/** Dollars for labels: whole amounts drop the cents, so $25.00 reads "$25". */
export function centsToShortDollars(cents: number) {
  return centsToDollars(cents).replace(/\.00$/, "");
}

export function centsToInput(cents: number) {
  return (cents / 100).toFixed(2);
}

export function parseQuantity(value: FormDataEntryValue | null) {
  // Older entry forms omit quantity and represent a single item or bundle.
  if (value === null) return 1;
  if (typeof value !== "string" || !/^\d+$/.test(value.trim())) return null;

  const quantity = Number(value);
  return Number.isInteger(quantity) && quantity > 0 && quantity <= 2147483647
    ? quantity
    : null;
}

export function itemLabel(item: { itemDescription: string; quantity: number }) {
  return item.quantity > 1
    ? `${item.quantity}x ${item.itemDescription}`
    : item.itemDescription;
}

export function itemTotalCents(item: {
  finalSoldPriceCents: number;
  quantity: number;
}) {
  // The stored price is per item (or per bundle); totals are always derived.
  return item.finalSoldPriceCents * item.quantity;
}

const BUSINESS_TIME_ZONE = "America/Los_Angeles";

function formatDate(value: Date | string, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone
  }).format(new Date(value));
}

/**
 * Format a sale's start or end date. These are calendar days with no time,
 * stored as midnight UTC, so they must be read back in UTC.
 */
export function shortDate(value: Date | string | null | undefined) {
  return value ? formatDate(value, "UTC") : "Not set";
}

/** Format a moment, such as when an item was added, as its Pacific day. */
export function shortPacificDate(value: Date | string) {
  return formatDate(value, BUSINESS_TIME_ZONE);
}

/** Today's Pacific calendar day as midnight UTC, comparable to sale dates. */
export function pacificToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    timeZone: BUSINESS_TIME_ZONE
  }).formatToParts(now);
  const part = (type: "year" | "month" | "day") =>
    Number(parts.find((entry) => entry.type === type)?.value);

  return new Date(Date.UTC(part("year"), part("month") - 1, part("day")));
}

export function saleDateRange(sale: {
  startDate: Date | string | null;
  endDate: Date | string | null;
}) {
  if (sale.startDate && sale.endDate) {
    const start = shortDate(sale.startDate);
    const end = shortDate(sale.endDate);

    return start === end ? start : `${start} - ${end}`;
  }

  if (sale.startDate) {
    return `Starts ${shortDate(sale.startDate)}`;
  }

  if (sale.endDate) {
    return `Ends ${shortDate(sale.endDate)}`;
  }

  return "Dates not set";
}

export function saleTitle(sale: { saleName: string | null; addressRaw: string }) {
  return sale.saleName ? `${sale.saleName}, ${sale.addressRaw}` : sale.addressRaw;
}

export function optionalString(value: FormDataEntryValue | null) {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function parseDateInput(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const date = new Date(`${value}T00:00:00Z`);
  const [year, month, day] = value.split("-").map(Number);
  return !Number.isNaN(date.getTime()) &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
    ? date
    : null;
}
