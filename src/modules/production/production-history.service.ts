import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { ListProductionAuditDto } from './dto/list-production-audit.dto';
import { ProductionAudit } from './entities/production-audit.entity';
import { ProductionRecord } from './entities/production-record.entity';
import { ProductionAuditAction } from './enums/production-audit-action.enum';
import { User } from '../users/entities/user.entity';
@Injectable()
export class ProductionHistoryService {
  constructor(private readonly db: DataSource) {}
  async list(companyId: number, query: ListProductionAuditDto) {
    const [events, total] = await this.db
      .getRepository(ProductionAudit)
      .findAndCount({
        where: {
          companyId,
          ...(query.recordId ? { recordId: query.recordId } : {}),
          ...(query.actorId ? { actorId: query.actorId } : {}),
          ...(query.action ? { action: query.action } : {}),
        },
        order: { id: 'DESC' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      });
    return {
      items: await this.responses(companyId, events),
      total,
      page: query.page,
      limit: query.limit,
    };
  }
  async get(companyId: number, id: number) {
    const event = await this.db
      .getRepository(ProductionAudit)
      .findOneBy({ companyId, id });
    if (!event) throw new NotFoundException('İşlem bulunamadı.');
    return (await this.responses(companyId, [event]))[0];
  }
  private async responses(companyId: number, events: ProductionAudit[]) {
    if (!events.length) return [];
    const [records, undos, actors] = await Promise.all([
      this.db.getRepository(ProductionRecord).find({
        where: { companyId, id: In(events.map((e) => e.recordId)) },
        select: { id: true, version: true },
      }),
      this.db.getRepository(ProductionAudit).find({
        where: { companyId, undoOfId: In(events.map((e) => e.id)) },
        select: { id: true, undoOfId: true },
      }),
      // Geçmişte "Kullanıcı #5" yerine kişinin adını göstermek için.
      this.db.getRepository(User).find({
        where: { companyId, id: In(events.map((e) => e.actorId)) },
        select: { id: true, name: true },
      }),
    ]);
    const versions = new Map(records.map((r) => [r.id, r.version]));
    const undone = new Map(undos.map((e) => [e.undoOfId, e.id]));
    const names = new Map(actors.map((u) => [u.id, u.name]));
    return events.map((e) => ({
      id: e.id,
      companyId: e.companyId,
      recordId: e.recordId,
      actorId: e.actorId,
      actorName: names.get(e.actorId) ?? null,
      action: e.action,
      reason: e.reason,
      beforeState: e.beforeState,
      afterState: e.afterState,
      undoOfId: e.undoOfId,
      createdAt: e.createdAt.toISOString(),
      undoUntil: e.undoUntil?.toISOString() ?? null,
      undoneByEventId: undone.get(e.id) ?? null,
      canUndo:
        e.action !== ProductionAuditAction.UNDO &&
        !!e.undoUntil &&
        e.undoUntil.getTime() > Date.now() &&
        !undone.has(e.id) &&
        versions.get(e.recordId) === e.afterState.version,
    }));
  }
}
