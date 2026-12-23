/** Returned by a server action when a form needs fixing before it can save. */
export type FormError = {
  /** The `name` of the field to fix. Omit it for a problem with the whole form. */
  field?: string;
  message: string;
};

export const PRICE_ERROR = "The price must be a number, like 12.50.";
export const QUANTITY_ERROR = "Quantity must be a whole number of at least 1.";
export const THRESHOLD_ERROR =
  "The report threshold must be a number, like 25.00.";
