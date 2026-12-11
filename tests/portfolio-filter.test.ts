import { describe, expect, it } from 'vitest';
import artworksData from '../src/content/artworks/items.json';
import {
  countArtworkCategories,
  filterArtworks,
  isWorkFilterKey,
  paginateItems,
  stepCircularIndex,
  type FilterableArtwork,
} from '../src/lib/portfolio-filter';

const artworks = artworksData as FilterableArtwork[];

describe('portfolio-filter with real 44-artwork dataset', () => {
  it('verifies all 44 real artworks are loaded and counted consistently', () => {
    const counts = countArtworkCategories(artworks);
    expect(counts.all).toBe(44);
    expect(counts.featured).toBe(10);
    expect(counts.insurance + counts.corporate + counts.product + counts.spatial).toBe(44);
  });

  it('filters featured highlights and individual categories accurately', () => {
    const featured = filterArtworks(artworks, 'featured');
    expect(featured.length).toBe(10);
    expect(featured.every((item) => item.featured)).toBe(true);

    const spatial = filterArtworks(artworks, 'spatial');
    expect(spatial.length).toBe(2);
    expect(spatial.every((item) => item.category === 'spatial')).toBe(true);

    const all = filterArtworks(artworks, 'all');
    expect(all.length).toBe(44);
  });

  it('validates allowed filter keys strictly', () => {
    expect(isWorkFilterKey('featured')).toBe(true);
    expect(isWorkFilterKey('insurance')).toBe(true);
    expect(isWorkFilterKey('all')).toBe(true);
    expect(isWorkFilterKey('invalid-cat')).toBe(false);
    expect(isWorkFilterKey(null)).toBe(false);
  });

  it('paginates cleanly and clamps out-of-range page numbers', () => {
    const p1 = paginateItems(artworks, 1, 9);
    expect(p1.slice.length).toBe(9);
    expect(p1.totalPages).toBe(5);
    expect(p1.startIndex).toBe(1);
    expect(p1.endIndex).toBe(9);

    const pLast = paginateItems(artworks, 99, 9);
    expect(pLast.page).toBe(5);
    expect(pLast.slice.length).toBe(8);
    expect(pLast.startIndex).toBe(37);
    expect(pLast.endIndex).toBe(44);

    const empty = paginateItems([], 1, 9);
    expect(empty.totalPages).toBe(1);
    expect(empty.startIndex).toBe(0);
    expect(empty.endIndex).toBe(0);
  });

  it('steps circular modal indexes safely in both directions', () => {
    expect(stepCircularIndex(0, -1, 10)).toBe(9);
    expect(stepCircularIndex(9, 1, 10)).toBe(0);
    expect(stepCircularIndex(3, 1, 10)).toBe(4);
    expect(stepCircularIndex(0, 1, 0)).toBe(-1);
  });
});
