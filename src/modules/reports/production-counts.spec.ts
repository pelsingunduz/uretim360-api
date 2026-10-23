import { productionCounts, CountableProduction } from './production-counts';
import type { ProductionDefinitionSnapshot } from '../production/types/production-state';
const row = (
  operationId: number,
  quantity: number,
  finalOperationId?: number | null,
  deletedAt: string | null = null,
): CountableProduction => ({
  operationId,
  quantity,
  deletedAt,
  definitionSnapshot: {
    product: {
      id: 1,
      name: 'Tişört',
      code: null,
      colorCode: null,
      ...(finalOperationId === undefined ? {} : { finalOperationId }),
    },
  } as ProductionDefinitionSnapshot,
});
describe('Production calculation rules #58', () => {
  it('counts cutting and sewing as 200 operations but only 100 finished units', () => {
    expect(productionCounts([row(1, 100, 2), row(2, 100, 2)])).toEqual({
      operationQuantity: 200,
      finishedQuantity: 100,
      unclassifiedRecordCount: 0,
      unclassifiedOperationQuantity: 0,
      completionCoverage: 'complete',
    });
  });
  it('preserves historical rules, excludes deleted rows and includes current corrected quantities', () => {
    expect(
      productionCounts([
        row(2, 120, 2),
        row(2, 50, 3),
        row(3, 25, 3),
        row(2, 999, 2, '2026-10-23'),
      ]).finishedQuantity,
    ).toBe(145);
  });
  it('reports missing and unset completion rules separately instead of treating them as known zero', () => {
    expect(
      productionCounts([row(2, 100), row(2, 20, null), row(2, 50, 2)]),
    ).toEqual({
      operationQuantity: 170,
      finishedQuantity: 50,
      unclassifiedRecordCount: 2,
      unclassifiedOperationQuantity: 120,
      completionCoverage: 'partial',
    });
  });
  it('returns empty totals and rejects unsafe integer totals', () => {
    expect(productionCounts([]).finishedQuantity).toBe(0);
    expect(() =>
      productionCounts([row(2, Number.MAX_SAFE_INTEGER, 2), row(2, 1, 2)]),
    ).toThrow(RangeError);
  });
});
