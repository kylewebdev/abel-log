/** Confirmation shown after an item is changed, keyed by its URL parameter. */
export const ITEM_NOTICES = {
  itemUpdated: "Item changes saved.",
  itemArchived: "Item archived.",
  itemRestored: "Item restored.",
  itemDeleted: "Item deleted."
} as const;

export type ItemNoticeKind = keyof typeof ITEM_NOTICES;

const NOTICE_POSITION_PARAM = "noticeAt";
const LOCAL_ORIGIN = "http://local.invalid";

/**
 * Adds the confirmation to the page the user returns to. `position` is the
 * list item the message appears above; without it, it goes at the top.
 */
export function itemNoticePath(
  next: string,
  notice: { kind: ItemNoticeKind; itemId: number; position: number | null }
) {
  const url = new URL(next, LOCAL_ORIGIN);
  if (url.origin !== LOCAL_ORIGIN) {
    return itemNoticePath("/sales", notice);
  }

  url.searchParams.set(notice.kind, String(notice.itemId));
  if (notice.position) {
    url.searchParams.set(NOTICE_POSITION_PARAM, String(notice.position));
  }
  return `${url.pathname}${url.search}`;
}

export function readItemNotice(
  params: Record<string, string | string[] | undefined>
) {
  const kind = (Object.keys(ITEM_NOTICES) as ItemNoticeKind[]).find(
    (key) => params[key]
  );
  if (!kind) {
    return null;
  }

  return {
    // Changes with every action, so repeating one announces it again.
    key: `${kind}-${params[kind]}`,
    message: ITEM_NOTICES[kind],
    position: Number(params[NOTICE_POSITION_PARAM]) || null
  };
}
