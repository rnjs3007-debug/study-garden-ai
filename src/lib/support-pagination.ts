export const SUPPORT_PAGE_SIZE = 50;
export function supportPagination(raw: string | string[] | undefined) {
  const parsed = typeof raw === "string" && /^[1-9]\d{0,7}$/.test(raw) ? Number(raw) : 1;
  // Keep PostgREST offsets in a safe signed-integer range; malformed input starts at page 1.
  const page = parsed <= Math.floor(2147483647 / SUPPORT_PAGE_SIZE) ? parsed : 1;
  return { page, from: (page - 1) * SUPPORT_PAGE_SIZE, to: page * SUPPORT_PAGE_SIZE };
}
