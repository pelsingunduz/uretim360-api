import { ProductionRecord } from './entities/production-record.entity';
import { ProductionRecordDto } from './dto/production-response.dto';
import { ProductionState } from './types/production-state';
export function productionState(record: ProductionRecord): ProductionState {
  return {
    productionDate: record.productionDate,
    productionLineId: record.productionLineId,
    workerId: record.workerId,
    operationId: record.operationId,
    timeSlotId: record.timeSlotId,
    productId: record.productId,
    quantity: record.quantity,
    note: record.note,
    definitionSnapshot: record.definitionSnapshot,
    version: record.version,
    updatedById: record.updatedById,
    deletedAt: record.deletedAt?.toISOString() ?? null,
    deletedById: record.deletedById,
  };
}
export function productionResponse(
  record: ProductionRecord,
): ProductionRecordDto {
  return {
    ...productionState(record),
    id: record.id,
    companyId: record.companyId,
    createdById: record.createdById,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}
