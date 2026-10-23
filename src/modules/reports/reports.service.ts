import { BadRequestException } from '@nestjs/common';
import { ProductionLine } from '../production-lines/entities/production-line.entity';
import { Worker } from '../workers/entities/worker.entity';
import { Product } from '../products/entities/product.entity';
import { Operation } from '../operations/entities/operation.entity';
import {
  ExportReportQueryDto,
  GroupedReportQueryDto,
  ReportGroupBy,
} from './dto/grouped-report-query.dto';
import { GroupedReportRowDto } from './dto/grouped-report-response.dto';
import { reportCsv } from './report-csv';
import {
  ForbiddenException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ProductionRecord } from '../production/entities/production-record.entity';
import { DailyReportResponseDto } from './dto/daily-report-response.dto';

@Injectable()
export class ReportsService {
  constructor(private readonly db: DataSource) {}
  async grouped(companyId: number, query: GroupedReportQueryDto) {
    const raw = await this.groupQuery(companyId, query)
      .offset((query.page - 1) * query.limit)
      .limit(query.limit + 1)
      .getRawMany<Record<string, string>>();
    return {
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      groupBy: query.groupBy,
      items: raw.slice(0, query.limit).map((row) => this.groupRow(row)),
      page: query.page,
      limit: query.limit,
      hasMore: raw.length > query.limit,
    };
  }
  async export(companyId: number, query: ExportReportQueryDto) {
    const rows = await this.groupQuery(companyId, query)
      .limit(10001)
      .getRawMany<Record<string, string>>();
    if (rows.length > 10000)
      throw new UnprocessableEntityException(
        'Dışa aktarma en fazla 10000 grup içerebilir; tarih veya tanım filtrelerini daraltın.',
      );
    return reportCsv(rows.map((row) => this.groupRow(row)));
  }
  private groupQuery(companyId: number, query: ExportReportQueryDto) {
    if (!Number.isSafeInteger(companyId) || companyId < 1)
      throw new ForbiddenException('Şirket kapsamı gerekli.');
    const days =
      (Date.parse(query.dateTo + 'T00:00:00Z') -
        Date.parse(query.dateFrom + 'T00:00:00Z')) /
      86400000;
    if (!Number.isFinite(days) || days < 0 || days > 365)
      throw new BadRequestException(
        'Tarih aralığı en fazla 366 gün olmalı ve başlangıç bitişten sonra olamaz.',
      );
    const dimensions = {
      [ReportGroupBy.LINE]: {
        entity: ProductionLine,
        field: 'productionLineId',
      },
      [ReportGroupBy.WORKER]: { entity: Worker, field: 'workerId' },
      [ReportGroupBy.PRODUCT]: { entity: Product, field: 'productId' },
      [ReportGroupBy.OPERATION]: { entity: Operation, field: 'operationId' },
    };
    const dimension = dimensions[query.groupBy];
    if (!dimension) throw new BadRequestException('Geçersiz gruplama.');
    const final = `record.definitionSnapshot -> 'product' ->> 'finalOperationId'`;
    const builder = this.db
      .getRepository(ProductionRecord)
      .createQueryBuilder('record')
      .innerJoin(
        dimension.entity,
        'definition',
        `definition.id = record.${dimension.field} AND definition.companyId = record.companyId`,
      )
      .select(`record.${dimension.field}`, 'id')
      .addSelect('definition.name', 'name')
      .addSelect('COUNT(*)', 'recordCount')
      .addSelect('COALESCE(SUM(record.quantity),0)', 'operationQuantity')
      .addSelect(
        `COALESCE(SUM(CASE WHEN ${final} = CAST(record.operationId AS text) THEN record.quantity ELSE 0 END),0)`,
        'finishedQuantity',
      )
      .addSelect(
        `COUNT(*) FILTER (WHERE ${final} IS NULL)`,
        'unclassifiedRecordCount',
      )
      .addSelect(
        `COALESCE(SUM(record.quantity) FILTER (WHERE ${final} IS NULL),0)`,
        'unclassifiedOperationQuantity',
      )
      .where('record.companyId = :companyId', { companyId })
      .andWhere('record.productionDate BETWEEN :dateFrom AND :dateTo', {
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
      })
      .andWhere('record.deletedAt IS NULL');
    for (const field of [
      'productionLineId',
      'workerId',
      'productId',
      'operationId',
      'timeSlotId',
    ] as const)
      if (query[field] !== undefined)
        builder.andWhere(`record.${field} = :${field}`, {
          [field]: query[field],
        });
    return builder
      .groupBy(`record.${dimension.field}`)
      .addGroupBy('definition.name')
      .orderBy('definition.name', 'ASC')
      .addOrderBy(`record.${dimension.field}`, 'ASC');
  }
  private groupRow(raw: Record<string, string>): GroupedReportRowDto {
    const number = (key: string) => {
      const value = Number(raw[key]);
      if (!Number.isSafeInteger(value) || value < 0)
        throw new UnprocessableEntityException(
          'Rapor toplamı güvenli tam sayı sınırını aşıyor.',
        );
      return value;
    };
    const unclassifiedRecordCount = number('unclassifiedRecordCount');
    return {
      id: number('id'),
      name: raw.name,
      recordCount: number('recordCount'),
      operationQuantity: number('operationQuantity'),
      finishedQuantity: number('finishedQuantity'),
      unclassifiedRecordCount,
      unclassifiedOperationQuantity: number('unclassifiedOperationQuantity'),
      completionCoverage: unclassifiedRecordCount ? 'partial' : 'complete',
    };
  }
  async daily(
    companyId: number,
    date: string,
  ): Promise<DailyReportResponseDto> {
    if (!Number.isSafeInteger(companyId) || companyId < 1)
      throw new ForbiddenException('Şirket kapsamı gerekli.');
    // Same rules as productionCounts; aggregate in PostgreSQL to avoid loading an entire day into memory.
    // A single statement gives all metrics one consistent database snapshot.
    const finalOperation = `record.definitionSnapshot -> 'product' ->> 'finalOperationId'`;
    const raw = await this.db
      .getRepository(ProductionRecord)
      .createQueryBuilder('record')
      .select('COUNT(*)', 'recordCount')
      .addSelect(
        'COUNT(DISTINCT record.productionLineId)',
        'productionLineCount',
      )
      .addSelect('COUNT(DISTINCT record.workerId)', 'workerCount')
      .addSelect('COUNT(DISTINCT record.operationId)', 'operationCount')
      .addSelect('COUNT(DISTINCT record.productId)', 'productCount')
      .addSelect('COALESCE(SUM(record.quantity), 0)', 'operationQuantity')
      .addSelect(
        `COALESCE(SUM(CASE WHEN ${finalOperation} = CAST(record.operationId AS text) THEN record.quantity ELSE 0 END), 0)`,
        'finishedQuantity',
      )
      .addSelect(
        `COUNT(*) FILTER (WHERE ${finalOperation} IS NULL)`,
        'unclassifiedRecordCount',
      )
      .addSelect(
        `COALESCE(SUM(record.quantity) FILTER (WHERE ${finalOperation} IS NULL), 0)`,
        'unclassifiedOperationQuantity',
      )
      .where('record.companyId = :companyId', { companyId })
      .andWhere('record.productionDate = :date', { date })
      .andWhere('record.deletedAt IS NULL')
      .getRawOne<Record<string, string>>();
    const number = (key: string) => {
      const value = Number(raw?.[key]);
      if (!Number.isSafeInteger(value) || value < 0)
        throw new UnprocessableEntityException(
          'Rapor toplamı güvenli tam sayı sınırını aşıyor.',
        );
      return value;
    };
    const unclassifiedRecordCount = number('unclassifiedRecordCount');
    return {
      date,
      companyId,
      recordCount: number('recordCount'),
      productionLineCount: number('productionLineCount'),
      workerCount: number('workerCount'),
      operationCount: number('operationCount'),
      productCount: number('productCount'),
      operationQuantity: number('operationQuantity'),
      finishedQuantity: number('finishedQuantity'),
      unclassifiedRecordCount,
      unclassifiedOperationQuantity: number('unclassifiedOperationQuantity'),
      completionCoverage: unclassifiedRecordCount ? 'partial' : 'complete',
    };
  }
}
