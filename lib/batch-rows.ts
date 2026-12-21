import { dollarsToCents, parseQuantity } from "./format";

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
