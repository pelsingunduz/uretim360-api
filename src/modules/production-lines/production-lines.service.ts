import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { ListQueryDto } from '../../common/dto/list-query.dto';
import { Company } from '../companies/entities/company.entity';
import { UserRole } from '../users/enums/user-role.enum';
import { ProductionLine } from './entities/production-line.entity';
import { CreateProductionLineDto } from './dto/create-production-line.dto';
import { UpdateProductionLineDto } from './dto/update-production-line.dto';
import { ProductionLineResponseDto } from './dto/production-line-response.dto';

function toResponse(record: ProductionLine): ProductionLineResponseDto {
  return {
    id: record.id,
    companyId: record.companyId,
    name: record.name,
    color: record.color,
    isActive: record.isActive,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}
@Injectable()
export class ProductionLinesService {
  constructor(
    private readonly db: DataSource,
    @InjectRepository(ProductionLine)
    private readonly records: Repository<ProductionLine>,
  ) {}

  async create(companyId: number, dto: CreateProductionLineDto) {
    this.requireCompany(companyId);
    try {
      return await this.db.transaction(async (manager) => {
        await this.lockActiveCompany(manager, companyId);
        const records = manager.getRepository(ProductionLine);
        return toResponse(
          await records.save(
            records.create({ name: dto.name, color: dto.color, companyId }),
          ),
        );
      });
    } catch (error) {
      this.rethrowConflict(error);
    }
  }

  async list(companyId: number, role: UserRole, query: ListQueryDto) {
    this.requireCompany(companyId);
    this.requireReader(role);
    if (role === UserRole.EMPLOYER && query.isActive === false)
      throw new ForbiddenException(
        'Çalışanlar yalnızca aktif tanımları görebilir.',
      );
    const active = role === UserRole.EMPLOYER ? true : query.isActive;
    const builder = this.records
      .createQueryBuilder('record')
      .where('record.companyId = :companyId', { companyId });
    if (active !== undefined)
      builder.andWhere('record.isActive = :active', { active });
    if (query.search)
      builder.andWhere('(record.name ILIKE :search)', {
        search: `%${query.search}%`,
      });
    const [records, total] = await builder
      .orderBy('record.name', 'ASC')
      .addOrderBy('record.id', 'ASC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();
    return {
      items: records.map(toResponse),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  async get(companyId: number, id: number, role: UserRole) {
    this.requireCompany(companyId);
    this.requireReader(role);
    const record = await this.records.findOneBy({
      id,
      companyId,
      ...(role === UserRole.EMPLOYER ? { isActive: true } : {}),
    });
    if (!record) throw new NotFoundException('Tanım bulunamadı.');
    return toResponse(record);
  }

  async update(companyId: number, id: number, dto: UpdateProductionLineDto) {
    this.requireCompany(companyId);
    if (!Object.values(dto).some((value) => value !== undefined))
      throw new BadRequestException('Güncellenecek alan yok.');
    try {
      return await this.db.transaction(async (manager) => {
        await this.lockActiveCompany(manager, companyId);
        const records = manager.getRepository(ProductionLine);
        const record = await records.findOne({
          where: { id, companyId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!record) throw new NotFoundException('Tanım bulunamadı.');
        if (dto.name !== undefined) record.name = dto.name;
        if (dto.color !== undefined) record.color = dto.color;
        return toResponse(await records.save(record));
      });
    } catch (error) {
      this.rethrowConflict(error);
    }
  }

  async setStatus(companyId: number, id: number, isActive: boolean) {
    this.requireCompany(companyId);
    return this.db.transaction(async (manager) => {
      await this.lockActiveCompany(manager, companyId);
      const records = manager.getRepository(ProductionLine);
      const record = await records.findOne({
        where: { id, companyId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!record) throw new NotFoundException('Tanım bulunamadı.');
      record.isActive = isActive;
      return toResponse(await records.save(record));
    });
  }

  private requireCompany(companyId: number): void {
    if (!Number.isSafeInteger(companyId) || companyId < 1)
      throw new ForbiddenException('Şirket kapsamı gerekli.');
  }
  private requireReader(role: UserRole): void {
    if (role !== UserRole.COMPANY_ADMIN && role !== UserRole.EMPLOYER)
      throw new ForbiddenException('Şirket hesabı gerekli.');
  }
  private async lockActiveCompany(
    manager: EntityManager,
    companyId: number,
  ): Promise<void> {
    const company = await manager.getRepository(Company).findOne({
      where: { id: companyId, isActive: true },
      lock: { mode: 'pessimistic_read' },
    });
    if (!company) throw new NotFoundException('Aktif şirket bulunamadı.');
  }
  private rethrowConflict(error: unknown): never {
    if (
      (error as { driverError?: { code?: string } }).driverError?.code ===
      '23505'
    )
      throw new ConflictException(
        'Bu tanım şirketinizde zaten var; pasif kayıtları da kontrol edin.',
      );
    throw error;
  }
}
