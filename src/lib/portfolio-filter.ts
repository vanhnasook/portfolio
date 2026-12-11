export type ArtworkCategory = 'insurance' | 'corporate' | 'product' | 'spatial';
export type WorkFilterKey = 'featured' | ArtworkCategory | 'all';

export interface FilterableArtwork {
  id: string;
  category: ArtworkCategory;
  featured: boolean;
}

export interface CategoryCounts {
  featured: number;
  insurance: number;
  corporate: number;
  product: number;
  spatial: number;
  all: number;
}

export const WORK_FILTERS: readonly WorkFilterKey[] = [
  'featured',
  'insurance',
  'corporate',
  'product',
  'spatial',
  'all',
] as const;

export function isWorkFilterKey(value: string | null | undefined): value is WorkFilterKey {
  return WORK_FILTERS.includes(value as WorkFilterKey);
}

export function filterArtworks<T extends FilterableArtwork>(
  items: readonly T[],
  filter: WorkFilterKey
): T[] {
  if (filter === 'all') {
    return [...items];
  }
  if (filter === 'featured') {
    return items.filter((item) => item.featured);
  }
  return items.filter((item) => item.category === filter);
}

export function countArtworkCategories(items: readonly FilterableArtwork[]): CategoryCounts {
  const counts: CategoryCounts = {
    featured: 0,
    insurance: 0,
    corporate: 0,
    product: 0,
    spatial: 0,
    all: items.length,
  };

  for (const item of items) {
    if (item.featured) counts.featured += 1;
    counts[item.category] += 1;
  }

  return counts;
}

export function paginateItems<T>(
  items: readonly T[],
  page: number,
  pageSize: number
): {
  slice: T[];
  page: number;
  totalPages: number;
  totalItems: number;
  startIndex: number;
  endIndex: number;
} {
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const safePage = Math.min(Math.max(1, Math.floor(page)), totalPages);
  const startOffset = (safePage - 1) * safePageSize;
  const slice = items.slice(startOffset, startOffset + safePageSize);

  return {
    slice,
    page: safePage,
    totalPages,
    totalItems,
    startIndex: totalItems === 0 ? 0 : startOffset + 1,
    endIndex: startOffset + slice.length,
  };
}

export function stepCircularIndex(currentIndex: number, delta: number, length: number): number {
  if (length <= 0) return -1;
  return ((currentIndex + delta) % length + length) % length;
}
