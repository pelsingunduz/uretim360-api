import { BadRequestException, Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { ProductionLine } from '../production-lines/entities/production-line.entity';
import { Worker } from '../workers/entities/worker.entity';
import { Operation } from '../operations/entities/operation.entity';
import { TimeSlot } from '../time-slots/entities/time-slot.entity';
import { Product } from '../products/entities/product.entity';
import { ProductionDefinitionSnapshot } from './types/production-state';

export interface ProductionReferenceIds {
  productionLineId: number;
  workerId: number;
  operationId: number;
  timeSlotId: number;
  productId: number;
}
@Injectable()
export class ProductionReferenceService {
  async snapshot(
    manager: EntityManager,
    companyId: number,
    ids: ProductionReferenceIds,
    previous?: ProductionDefinitionSnapshot,
  ): Promise<ProductionDefinitionSnapshot> {
    // Snapshot = kayıt anındaki tanımların kopyası. İşçinin adı sonradan değişse bile
    // geçmiş üretimde eski ad görünür. Düzenlemede seçili kimlik değişmediyse eski kopya korunur.
    const result = previous
      ? structuredClone(previous)
      : ({} as ProductionDefinitionSnapshot);
    if (!previous || previous.productionLine.id !== ids.productionLineId) {
      const row = await manager.getRepository(ProductionLine).findOne({
        where: { id: ids.productionLineId, companyId, isActive: true },
        lock: { mode: 'pessimistic_read' },
      });
      if (!row)
        throw new BadRequestException(
          'Bant aktif değil veya şirketinize ait değil.',
        );
      result.productionLine = { id: row.id, name: row.name, color: row.color };
    }
    if (!previous || previous.worker.id !== ids.workerId) {
      const row = await manager.getRepository(Worker).findOne({
        where: { id: ids.workerId, companyId, isActive: true },
        lock: { mode: 'pessimistic_read' },
      });
      if (!row)
        throw new BadRequestException(
          'İşçi aktif değil veya şirketinize ait değil.',
        );
      result.worker = { id: row.id, name: row.name };
    }
    if (!previous || previous.operation.id !== ids.operationId) {
      const row = await manager.getRepository(Operation).findOne({
        where: { id: ids.operationId, companyId, isActive: true },
        lock: { mode: 'pessimistic_read' },
      });
      if (!row)
        throw new BadRequestException(
          'Operasyon aktif değil veya şirketinize ait değil.',
        );
      result.operation = { id: row.id, name: row.name, category: row.category };
    }
    if (!previous || previous.timeSlot.id !== ids.timeSlotId) {
      const row = await manager.getRepository(TimeSlot).findOne({
        where: { id: ids.timeSlotId, companyId, isActive: true },
        lock: { mode: 'pessimistic_read' },
      });
      if (!row)
        throw new BadRequestException(
          'Saat aralığı aktif değil veya şirketinize ait değil.',
        );
      result.timeSlot = {
        id: row.id,
        name: row.name,
        startTime: row.startTime.slice(0, 5),
        endTime: row.endTime.slice(0, 5),
        crossesMidnight: row.endTime < row.startTime,
      };
    }
    if (!previous || previous.product.id !== ids.productId) {
      const row = await manager.getRepository(Product).findOne({
        where: { id: ids.productId, companyId, isActive: true },
        lock: { mode: 'pessimistic_read' },
      });
      if (!row)
        throw new BadRequestException(
          'Ürün aktif değil veya şirketinize ait değil.',
        );
      result.product = {
        id: row.id,
        name: row.name,
        code: row.code,
        colorCode: row.colorCode,
        finalOperationId: row.finalOperationId,
      };
    }
    return result;
  }
}
