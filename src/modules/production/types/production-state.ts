export interface ProductionDefinitionSnapshot {
  productionLine: { id: number; name: string; color: string };
  worker: { id: number; name: string };
  operation: { id: number; name: string; category: string };
  timeSlot: {
    id: number;
    name: string;
    startTime: string;
    endTime: string;
    crossesMidnight: boolean;
  };
  product: {
    id: number;
    name: string;
    code: string | null;
    colorCode: string | null;
    // Older snapshots lack this field; absence means the completion rule was unknown.
    finalOperationId?: number | null;
  };
}
export interface ProductionState {
  productionDate: string;
  productionLineId: number;
  workerId: number;
  operationId: number;
  timeSlotId: number;
  productId: number;
  quantity: number;
  note: string;
  definitionSnapshot: ProductionDefinitionSnapshot;
  version: number;
  updatedById: number;
  deletedAt: string | null;
  deletedById: number | null;
}
