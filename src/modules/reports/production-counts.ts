import type { ProductionDefinitionSnapshot } from '../production/types/production-state';

export interface CountableProduction {
  operationId: number;
  quantity: number;
  deletedAt: Date | string | null;
  definitionSnapshot: ProductionDefinitionSnapshot;
}

/** İşlem adedi ile bitmiş ürün adedi farklıdır: 10 dikim + 10 paketleme = 20 işlem olabilir.
 * Paketleme son operasyonsa bu örnekte bitmiş adet 10 olur; 20 farklı ürün üretilmiş sayılmaz. */
export function productionCounts(records: Iterable<CountableProduction>) {
  let operationQuantity = 0;
  let finishedQuantity = 0;
  let unclassifiedRecordCount = 0;
  let unclassifiedOperationQuantity = 0;
  for (const record of records) {
    if (record.deletedAt !== null) continue;
    operationQuantity += record.quantity;
    const finalOperationId = record.definitionSnapshot.product.finalOperationId;
    // Son operasyon tanımlanmamışsa bu kaydın bitmiş ürün sayısına katkısını bilemeyiz.
    // Bu durumda sonuç kapsamı partial (eksik) olur; işlem adedi yine toplama dahildir.
    if (finalOperationId == null) {
      unclassifiedRecordCount += 1;
      unclassifiedOperationQuantity += record.quantity;
    } else if (record.operationId === finalOperationId) {
      finishedQuantity += record.quantity;
    }
  }
  // Çok büyük toplamlar JavaScript sayı sınırını aşarsa sessizce yanlış sonuç verme.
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
