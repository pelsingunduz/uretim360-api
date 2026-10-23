import type { ProductionDefinitionSnapshot } from '../production/types/production-state';

export interface CountableProduction {
  operationId: number;
  quantity: number;
  deletedAt: Date | string | null;
  definitionSnapshot: ProductionDefinitionSnapshot;
}

/** Quantities are reported operations and completions, not distinct physical units. */
export function productionCounts(records: Iterable<CountableProduction>) {
  let operationQuantity = 0;
  let finishedQuantity = 0;
  let unclassifiedRecordCount = 0;
  let unclassifiedOperationQuantity = 0;
  for (const record of records) {
    if (record.deletedAt !== null) continue;
    operationQuantity += record.quantity;
    const finalOperationId = record.definitionSnapshot.product.finalOperationId;
    if (finalOperationId == null) {
      unclassifiedRecordCount += 1;
      unclassifiedOperationQuantity += record.quantity;
    } else if (record.operationId === finalOperationId) {
      finishedQuantity += record.quantity;
    }
  }
  // Never silently lose integer precision when several large records are aggregated.
  for (const value of [
    operationQuantity,
    finishedQuantity,
    unclassifiedRecordCount,
    unclassifiedOperationQuantity,
  ]) {
    if (!Number.isSafeInteger(value))
      throw new RangeError('Rapor toplamı güvenli tam sayı sınırını aşıyor.');
  }
  return {
    operationQuantity,
    finishedQuantity,
    unclassifiedRecordCount,
    unclassifiedOperationQuantity,
    completionCoverage: unclassifiedRecordCount
      ? ('partial' as const)
      : ('complete' as const),
  };
}
