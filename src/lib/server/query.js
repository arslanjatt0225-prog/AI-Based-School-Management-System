/**
 * Reusable query sorting & pagination helper for Next.js API route handlers.
 * Never mutates the original array; applies safe allow-listed sort keys.
 */
export function sortAndPaginate(items, searchParams, { allowedSortFields = [], defaultSortField = null, defaultSortOrder = 'asc' } = {}) {
  const list = Array.isArray(items) ? [...items] : [];
  const rawSortBy = String(searchParams.get('sortBy') || '').trim();
  const sortOrder = String(searchParams.get('sortOrder') || defaultSortOrder).toLowerCase() === 'desc' ? 'desc' : 'asc';
  const sortBy = allowedSortFields.includes(rawSortBy) ? rawSortBy : defaultSortField;

  if (sortBy) {
    list.sort((a, b) => {
      const av = a?.[sortBy] ?? '';
      const bv = b?.[sortBy] ?? '';
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortOrder === 'asc' ? av - bv : bv - av;
      }
      const cmp = String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: 'base' });
      return sortOrder === 'asc' ? cmp : -cmp;
    });
  }

  const total = list.length;
  const pageParam = searchParams.get('page');
  const limitParam = searchParams.get('limit');

  if (!pageParam && !limitParam) {
    return {
      items: list,
      total,
      pagination: {
        page: 1,
        limit: total || 50,
        total,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    };
  }

  const limit = Math.min(200, Math.max(1, Number.parseInt(limitParam || '25', 10) || 25));
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(totalPages, Math.max(1, Number.parseInt(pageParam || '1', 10) || 1));
  const start = (page - 1) * limit;
  const paged = list.slice(start, start + limit);

  return {
    items: paged,
    total,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
}
