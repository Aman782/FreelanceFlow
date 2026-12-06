/** Number of records to skip for a 1-based page. */
export function pageToSkip({ page, limit }) {
  return (page - 1) * limit;
}

/** The `meta` object returned alongside every list response. */
export function buildPageMeta({ page, limit }, total) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}
