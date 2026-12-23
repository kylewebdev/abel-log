import { dollarsToCents, parseQuantity } from "./format";

/** What someone types for one row of the batch form. */
export type BatchRow = { description: string; price: string; quantity: string };

export type BatchRowStatus =
  | "empty"
  | "incomplete"
  | "invalidPrice"
  | "invalidQuantity"
  | "ready";

/**
 * Shared by the batch form and its server action so a row the form calls
 * "Ready" is always a row the server saves.
 */
export function batchRowStatus(row: {
  description: string;
  price: string;
  quantity: string | null;
}): BatchRowStatus {
  const hasDescription = Boolean(row.description.trim());
  const hasPrice = Boolean(row.price.trim());

  if (!hasDescription && !hasPrice) return "empty";
  if (!hasDescription || !hasPrice) return "incomplete";
  if (dollarsToCents(row.price) === null) return "invalidPrice";
  if (parseQuantity(row.quantity) === null) return "invalidQuantity";
  return "ready";
}

/** Read rows kept in the browser. Returns null unless they are usable. */
export function parseSavedBatchRows(json: string | null): BatchRow[] | null {
  if (!json) return null;

  try {
    const rows: unknown = JSON.parse(json);
    if (!Array.isArray(rows) || rows.length === 0) return null;

    const valid = rows.every(
      (row) =>
        typeof row?.description === "string" &&
        typeof row.price === "string" &&
        typeof row.quantity === "string"
    );
    return valid
      ? rows.map(({ description, price, quantity }) => ({
          description,
          price,
          quantity
        }))
      : null;
  } catch {
    return null;
  }
}
