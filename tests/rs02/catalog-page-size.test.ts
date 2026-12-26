import { describe, expect, it } from 'vitest';
import { catalogPageSizeFromQuery, DEFAULT_CATALOG_PAGE_SIZE } from '../../src/engine/catalog-loader';
describe('RS-02E bounded catalog batch comparison', () => {
  it.each([12,24,36])('retains explicit benchmark batch %s', size => {
    expect(catalogPageSizeFromQuery('limit='+size)).toBe(size);
  });
  it.each(['','limit=0','limit=13','limit=60','limit=10000','limit=12.5','limit=NaN','limit=12&limit=36'])('defaults safely for %s', query => {
    expect(catalogPageSizeFromQuery(query)).toBe(DEFAULT_CATALOG_PAGE_SIZE);
  });
});
