import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager, IsNull } from 'typeorm';
import { hashToken } from '../../common/security/token';
import { Company } from '../companies/entities/company.entity';
import { User } from '../users/entities/user.entity';
import { UserRole } from '../users/enums/user-role.enum';
import { CreateProductionRecordDto } from './dto/create-production-record.dto';
import { ListProductionRecordsDto } from './dto/list-production-records.dto';
import {
  ProductionMutationDto,
  UpdateProductionRecordDto,
} from './dto/production-mutation.dto';
import { ProductionMutationResponseDto } from './dto/production-response.dto';
import { ProductionAudit } from './entities/production-audit.entity';
import { ProductionRecord } from './entities/production-record.entity';
import { ProductionAuditAction } from './enums/production-audit-action.enum';
import {
  productionResponse,
  productionState,
} from './production-record.mapper';
import { ProductionReferenceService } from './production-reference.service';
import { ProductionState } from './types/production-state';

@Injectable()
export class ProductionService {
  constructor(
    private readonly db: DataSource,
    private readonly references: ProductionReferenceService,
  ) {}

  async create(
    companyId: number,
    actorId: number,
    dto: CreateProductionRecordDto,
  ): Promise<ProductionMutationResponseDto> {
    this.requireCompany(companyId);
    // requestId bu gönderimin kimliği; requestHash ise gönderilen içeriğin özetidir.
    // Aynı kimlikle farklı içerik gönderilirse, eski kayıt yanlışlıkla tekrar kullanılamaz.
    const requestHash = hashToken(
      JSON.stringify([
        dto.productionDate,
        dto.productionLineId,
        dto.workerId,
        dto.operationId,
        dto.timeSlotId,
        dto.productId,
        dto.quantity,
        dto.note ?? '',
      ]),
    );
    try {
      return await this.db.transaction(async (manager) => {
        await this.lockActor(manager, companyId, actorId, false);
        const records = manager.getRepository(ProductionRecord);
        const existing = await records
          .createQueryBuilder('record')
          .addSelect('record.createRequestHash')
          .where(
            'record.companyId = :companyId AND record.createRequestId = :requestId',
            { companyId, requestId: dto.requestId },
          )
          .setLock('pessimistic_write')
          .getOne();
        if (existing)
          return this.replay(manager, existing, requestHash, actorId);
        const definitionSnapshot = await this.references.snapshot(
          manager,
          companyId,
          dto,
        );
        // Eşzamanlı iki istek gelirse benzersizlik kuralını veritabanı uygular.
        // orIgnore çakışan eklemeyi atlar; aşağıdaki kod bunun tekrar mı, başka çakışma mı olduğunu ayırır.
        const inserted = await manager
          .createQueryBuilder()
          .insert()
          .into(ProductionRecord)
          .values({
            companyId,
            productionDate: dto.productionDate,
            productionLineId: dto.productionLineId,
            workerId: dto.workerId,
            operationId: dto.operationId,
            timeSlotId: dto.timeSlotId,
            productId: dto.productId,
            quantity: dto.quantity,
            note: dto.note ?? '',
            definitionSnapshot,
            createRequestId: dto.requestId,
            createRequestHash: requestHash,
            createdById: actorId,
            updatedById: actorId,
          })
          .orIgnore()
          .returning('id')
          .execute();
        const id = (inserted.raw as Array<{ id: number }>)[0]?.id;
        if (!id) {
          const retried = await records
            .createQueryBuilder('record')
            .addSelect('record.createRequestHash')
            .where(
              'record.companyId = :companyId AND record.createRequestId = :requestId',
              { companyId, requestId: dto.requestId },
            )
            .setLock('pessimistic_write')
            .getOne();
          if (retried)
            return this.replay(manager, retried, requestHash, actorId);
          throw new ConflictException(
            'Bu gün, bant, işçi, operasyon, saat ve ürün için aktif kayıt var. Adedi mevcut kayıtta düzeltin.',
          );
        }
        const record = await records.findOneByOrFail({ id, companyId });
        const event = await this.audit(
          manager,
          record,
          actorId,
          ProductionAuditAction.CREATE,
          'Üretim kaydı oluşturuldu.',
          null,
        );
        return this.result(record, event);
      });
    } catch (error) {
      this.rethrowConflict(error);
    }
  }

  async list(
    companyId: number,
    role: UserRole,
    query: ListProductionRecordsDto,
  ) {
    this.requireCompany(companyId);
    this.requireReader(role);
    if (query.includeDeleted && role !== UserRole.COMPANY_ADMIN)
      throw new ForbiddenException(
        'Silinen kayıtları yalnızca şirket yöneticisi görebilir.',
      );
    if (query.dateFrom && query.dateTo && query.dateFrom > query.dateTo)
      throw new BadRequestException('Başlangıç tarihi bitişten sonra olamaz.');
    const builder = this.db
      .getRepository(ProductionRecord)
      .createQueryBuilder('record')
      .where('record.companyId = :companyId', { companyId });
    if (!query.includeDeleted) builder.andWhere('record.deletedAt IS NULL');
    if (query.dateFrom)
      builder.andWhere('record.productionDate >= :dateFrom', {
        dateFrom: query.dateFrom,
      });
    if (query.dateTo)
      builder.andWhere('record.productionDate <= :dateTo', {
        dateTo: query.dateTo,
      });
    for (const field of [
      'productionLineId',
      'workerId',
      'operationId',
      'timeSlotId',
      'productId',
      'createdById',
    ] as const) {
      if (query[field] !== undefined)
        builder.andWhere(`record.${field} = :${field}`, {
          [field]: query[field],
        });
    }
    if (query.search)
      builder.andWhere(
        `(record.definitionSnapshot -> 'productionLine' ->> 'name' ILIKE :search OR record.definitionSnapshot -> 'worker' ->> 'name' ILIKE :search OR record.definitionSnapshot -> 'operation' ->> 'name' ILIKE :search OR record.definitionSnapshot -> 'product' ->> 'name' ILIKE :search)`,
        { search: `%${query.search}%` },
      );
    const [records, total] = await builder
      .orderBy('record.productionDate', 'DESC')
      .addOrderBy('record.id', 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();
    return {
      items: records.map(productionResponse),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  async get(companyId: number, id: number, role: UserRole) {
    this.requireCompany(companyId);
    this.requireReader(role);
    const record = await this.db
      .getRepository(ProductionRecord)
      .findOneBy({
        id,
        companyId,
        ...(role === UserRole.EMPLOYER ? { deletedAt: IsNull() } : {}),
      });
    if (!record) throw new NotFoundException('Üretim kaydı bulunamadı.');
    return productionResponse(record);
  }

  async update(
    companyId: number,
    actorId: number,
    id: number,
    dto: UpdateProductionRecordDto,
  ) {
    this.requireCompany(companyId);
    try {
      return await this.db.transaction(async (manager) => {
        await this.lockActor(manager, companyId, actorId, true);
        const record = await this.lockRecord(manager, companyId, id);
        this.requireVersion(record, dto.version);
        if (record.deletedAt)
          throw new ConflictException('Silinmiş kayıt düzenlenemez.');
        const before = productionState(record);
        for (const field of [
          'productionDate',
          'productionLineId',
          'workerId',
          'operationId',
          'timeSlotId',
          'productId',
          'quantity',
          'note',
        ] as const) {
          const value = dto[field];
          if (value !== undefined) Object.assign(record, { [field]: value });
        }
        if (JSON.stringify(before) === JSON.stringify(productionState(record)))
          throw new BadRequestException('Değiştirilecek bilgi yok.');
        record.definitionSnapshot = await this.references.snapshot(
          manager,
          companyId,
          record,
          before.definitionSnapshot,
        );
        record.version += 1;
        record.updatedById = actorId;
        await manager.save(record);
        return this.result(
          record,
          await this.audit(
            manager,
            record,
            actorId,
            ProductionAuditAction.UPDATE,
            dto.reason,
            before,
          ),
        );
      });
    } catch (error) {
      this.rethrowConflict(error);
    }
  }

  async remove(
    companyId: number,
    actorId: number,
    id: number,
    dto: ProductionMutationDto,
  ) {
    this.requireCompany(companyId);
    return this.db.transaction(async (manager) => {
      await this.lockActor(manager, companyId, actorId, true);
      const record = await this.lockRecord(manager, companyId, id);
      this.requireVersion(record, dto.version);
      if (record.deletedAt)
        throw new ConflictException('Kayıt zaten silinmiş.');
      const before = productionState(record);
      // Kaydı tablodan kaldırma; silinme zamanını yaz. Buna soft delete denir; geçmiş korunur.
      record.deletedAt = new Date();
      record.deletedById = actorId;
      record.updatedById = actorId;
      record.version += 1;
      await manager.save(record);
      return this.result(
        record,
        await this.audit(
          manager,
          record,
          actorId,
          ProductionAuditAction.DELETE,
          dto.reason,
          before,
        ),
      );
    });
  }

  async undo(
    companyId: number,
    actorId: number,
    auditId: number,
    dto: ProductionMutationDto,
  ) {
    this.requireCompany(companyId);
    try {
      return await this.db.transaction(async (manager) => {
        await this.lockActor(manager, companyId, actorId, true);
        const events = manager.getRepository(ProductionAudit);
        const event = await events.findOneBy({ id: auditId, companyId });
        if (!event) throw new NotFoundException('İşlem bulunamadı.');
        const record = await this.lockRecord(
          manager,
          companyId,
          event.recordId,
        );
        this.requireVersion(record, dto.version);
        if (
          event.action === ProductionAuditAction.UNDO ||
          !event.undoUntil ||
          event.undoUntil.getTime() <= Date.now()
        )
          throw new ConflictException(
            'Bu işlem geri alınamaz veya 15 dakikalık süre dolmuş.',
          );
        if (await events.existsBy({ companyId, undoOfId: event.id }))
          throw new ConflictException('İşlem daha önce geri alınmış.');
        if (record.version !== event.afterState.version)
          throw new ConflictException(
            'Kayıt bu işlemden sonra değişmiş. Sonraki değişiklik ezilemez.',
          );
        const before = productionState(record);
        const nextVersion = record.version + 1;
        if (event.action === ProductionAuditAction.CREATE) {
          record.deletedAt = new Date();
          record.deletedById = actorId;
        } else {
          if (!event.beforeState)
            throw new ConflictException('Geri alınacak durum bulunamadı.');
          const state = event.beforeState;
          Object.assign(record, {
            productionDate: state.productionDate,
            productionLineId: state.productionLineId,
            workerId: state.workerId,
            operationId: state.operationId,
            timeSlotId: state.timeSlotId,
            productId: state.productId,
            quantity: state.quantity,
            note: state.note,
            definitionSnapshot: state.definitionSnapshot,
            deletedAt: state.deletedAt ? new Date(state.deletedAt) : null,
            deletedById: state.deletedById,
          });
        }
        record.version = nextVersion;
        record.updatedById = actorId;
        await manager.save(record);
        return this.result(
          record,
          await this.audit(
            manager,
            record,
            actorId,
            ProductionAuditAction.UNDO,
            dto.reason,
            before,
            event.id,
          ),
        );
      });
    } catch (error) {
      this.rethrowConflict(error);
    }
  }

  private async replay(
    manager: EntityManager,
    record: ProductionRecord,
    hash: string,
    actorId: number,
  ) {
    if (record.createRequestHash !== hash || record.createdById !== actorId)
      throw new ConflictException(
        'requestId daha önce başka bir istek için kullanılmış.',
      );
    if (record.deletedAt)
      throw new ConflictException(
        'Bu isteğin oluşturduğu kayıt silinmiş. Yeni kayıt için yeni requestId kullanın.',
      );
    const event = await manager
      .getRepository(ProductionAudit)
      .findOneByOrFail({
        companyId: record.companyId,
        recordId: record.id,
        action: ProductionAuditAction.CREATE,
      });
    return this.result(record, event, true);
  }
  private result(
    record: ProductionRecord,
    event: ProductionAudit,
    replayed = false,
  ): ProductionMutationResponseDto {
    return {
      record: productionResponse(record),
      auditId: event.id,
      undoUntil: event.undoUntil?.toISOString() ?? null,
      replayed,
    };
  }
  // İşlemin önceki ve sonraki halini sakla: kim, neyi, neden değiştirdi?
  // Geri alma işlemi için de bu kayıt kullanılır; geri alma süresi 15 dakikadır.
  private async audit(
    manager: EntityManager,
    record: ProductionRecord,
    actorId: number,
    action: ProductionAuditAction,
    reason: string,
    beforeState: ProductionState | null,
    undoOfId: number | null = null,
  ) {
    const events = manager.getRepository(ProductionAudit);
    return events.save(
      events.create({
        companyId: record.companyId,
        recordId: record.id,
        actorId,
        action,
        reason,
        beforeState,
        afterState: productionState(record),
        undoOfId,
        undoUntil:
          action === ProductionAuditAction.UNDO
            ? null
            : new Date(Date.now() + 15 * 60000),
      }),
    );
  }
  private async lockActor(
    manager: EntityManager,
    companyId: number,
    actorId: number,
    adminOnly: boolean,
  ) {
    const company = await manager
      .getRepository(Company)
      .findOne({
        where: { id: companyId, isActive: true },
        lock: { mode: 'pessimistic_read' },
      });
    if (!company) throw new ForbiddenException('Aktif şirket hesabı gerekli.');
    const actor = await manager
      .getRepository(User)
      .findOne({
        where: { id: actorId, companyId, isActive: true },
        lock: { mode: 'pessimistic_read' },
      });
    if (
      !actor ||
      (adminOnly
        ? actor.role !== UserRole.COMPANY_ADMIN
        : ![UserRole.COMPANY_ADMIN, UserRole.EMPLOYER].includes(actor.role))
    )
      throw new ForbiddenException('Bu işlem için yetkiniz yok.');
  }
  private async lockRecord(
    manager: EntityManager,
    companyId: number,
    id: number,
  ) {
    const record = await manager
      .getRepository(ProductionRecord)
      .findOne({
        where: { id, companyId },
        lock: { mode: 'pessimistic_write' },
      });
    if (!record) throw new NotFoundException('Üretim kaydı bulunamadı.');
    return record;
  }
  // İki kişi aynı kaydı açmış olabilir. Eski version ile gelen değişikliği reddederek
  // birinin diğerinin yeni düzeltmesini fark etmeden ezmesini engelleriz.
  private requireVersion(record: ProductionRecord, version: number) {
    if (record.version !== version)
      throw new ConflictException(
        'Kayıt başka biri tarafından değiştirildi. Güncel sürümü alın.',
      );
  }
  private requireCompany(companyId: number) {
    if (!Number.isSafeInteger(companyId) || companyId < 1)
      throw new ForbiddenException('Şirket kapsamı gerekli.');
  }
  private requireReader(role: UserRole) {
    if (![UserRole.COMPANY_ADMIN, UserRole.EMPLOYER].includes(role))
      throw new ForbiddenException('Şirket hesabı gerekli.');
  }
  private rethrowConflict(error: unknown): never {
    const code = (error as { driverError?: { code?: string } }).driverError
      ?.code;
    if (code === '23505')
      throw new ConflictException(
        'Aynı üretim kombinasyonunda aktif kayıt var veya işlem zaten geri alınmış.',
      );
    if (code === '23503')
      throw new ConflictException(
        'Bağlı tanım veya kullanıcı artık mevcut değil; işlem tamamlanamadı.',
      );
    throw error;
  }
}
