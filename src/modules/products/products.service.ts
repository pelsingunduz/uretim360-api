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
import { Operation } from '../operations/entities/operation.entity';
import { Company } from '../companies/entities/company.entity';
import { UserRole } from '../users/enums/user-role.enum';
import { Product } from './entities/product.entity';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductResponseDto } from './dto/product-response.dto';

function toResponse(record: Product): ProductResponseDto {
  return {
    id: record.id,
    companyId: record.companyId,
    name: record.name,
    code: record.code,
    colorCode: record.colorCode,
    finalOperationId: record.finalOperationId,
    isActive: record.isActive,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}
@Injectable()
export class ProductsService {
  constructor(
    private readonly db: DataSource,
    @InjectRepository(Product) private readonly records: Repository<Product>,
  ) {}

  async create(companyId: number, dto: CreateProductDto) {
    this.requireCompany(companyId);
    try {
      return await this.db.transaction(async (manager) => {
        await this.lockActiveCompany(manager, companyId);
        await this.validateFinalOperation(
          manager,
          companyId,
          dto.finalOperationId,
        );
        const records = manager.getRepository(Product);
        return toResponse(
          await records.save(
            records.create({
              name: dto.name,
              code: dto.code,
              colorCode: dto.colorCode,
              finalOperationId: dto.finalOperationId ?? null,
              companyId,
            }),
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
      builder.andWhere(
        '(record.name ILIKE :search OR record.code ILIKE :search OR record.colorCode ILIKE :search)',
        { search: `%${query.search}%` },
      );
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

  async update(companyId: number, id: number, dto: UpdateProductDto) {
    this.requireCompany(companyId);
    if (!Object.values(dto).some((value) => value !== undefined))
      throw new BadRequestException('Güncellenecek alan yok.');
    try {
      return await this.db.transaction(async (manager) => {
        await this.lockActiveCompany(manager, companyId);
        const records = manager.getRepository(Product);
        const record = await records.findOne({
          where: { id, companyId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!record) throw new NotFoundException('Tanım bulunamadı.');
        if (
          dto.finalOperationId !== undefined &&
          dto.finalOperationId !== record.finalOperationId
        ) {
          await this.validateFinalOperation(
            manager,
            companyId,
            dto.finalOperationId,
          );
          record.finalOperationId = dto.finalOperationId;
        }
        if (dto.name !== undefined) record.name = dto.name;
        if (dto.code !== undefined) record.code = dto.code;
        if (dto.colorCode !== undefined) record.colorCode = dto.colorCode;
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
      const records = manager.getRepository(Product);
      const record = await records.findOne({
        where: { id, companyId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!record) throw new NotFoundException('Tanım bulunamadı.');
      record.isActive = isActive;
      return toResponse(await records.save(record));
    });
  }

  private async validateFinalOperation(
    manager: EntityManager,
    companyId: number,
    id: number | null | undefined,
  ) {
    if (id == null) return;
    const operation = await manager
      .getRepository(Operation)
      .findOne({
        where: { id, companyId, isActive: true },
        lock: { mode: 'pessimistic_read' },
      });
    if (!operation)
      throw new BadRequestException(
        'Son operasyon aktif değil veya şirketinize ait değil.',
      );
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
        'Bu ürün kodu şirketinizde zaten kullanılıyor.',
      );
    throw error;
  }
}
