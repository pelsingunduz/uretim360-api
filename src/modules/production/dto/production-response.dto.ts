import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PickType,
} from '@nestjs/swagger';
import { ProductionLineResponseDto } from '../../production-lines/dto/production-line-response.dto';
import { WorkerResponseDto } from '../../workers/dto/worker-response.dto';
import { OperationResponseDto } from '../../operations/dto/operation-response.dto';
import { TimeSlotResponseDto } from '../../time-slots/dto/time-slot-response.dto';
import { ProductResponseDto } from '../../products/dto/product-response.dto';
import { CreateProductionRecordDto } from './create-production-record.dto';
import { ProductionAuditAction } from '../enums/production-audit-action.enum';
class LineSnapshotDto extends PickType(ProductionLineResponseDto, [
  'id',
  'name',
  'color',
] as const) {}
class WorkerSnapshotDto extends PickType(WorkerResponseDto, [
  'id',
  'name',
] as const) {}
class OperationSnapshotDto extends PickType(OperationResponseDto, [
  'id',
  'name',
  'category',
] as const) {}
class TimeSlotSnapshotDto extends PickType(TimeSlotResponseDto, [
  'id',
  'name',
  'startTime',
  'endTime',
  'crossesMidnight',
] as const) {}
class ProductSnapshotDto extends PickType(ProductResponseDto, [
  'id',
  'name',
  'code',
  'colorCode',
] as const) {
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description:
      'Kayıt anındaki son operasyon; eski kayıtlarda bulunmayabilir.',
  })
  finalOperationId?: number | null;
}
export class DefinitionSnapshotDto {
  @ApiProperty({ type: LineSnapshotDto }) productionLine: LineSnapshotDto;
  @ApiProperty({ type: WorkerSnapshotDto }) worker: WorkerSnapshotDto;
  @ApiProperty({ type: OperationSnapshotDto }) operation: OperationSnapshotDto;
  @ApiProperty({ type: TimeSlotSnapshotDto }) timeSlot: TimeSlotSnapshotDto;
  @ApiProperty({ type: ProductSnapshotDto }) product: ProductSnapshotDto;
}
export class ProductionStateDto extends OmitType(CreateProductionRecordDto, [
  'requestId',
  'note',
] as const) {
  @ApiProperty() note: string;
  @ApiProperty({ type: DefinitionSnapshotDto })
  definitionSnapshot: DefinitionSnapshotDto;
  @ApiProperty() version: number;
  @ApiProperty() updatedById: number;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  deletedAt: string | null;
  @ApiProperty({ type: Number, nullable: true }) deletedById: number | null;
}
export class ProductionRecordDto extends ProductionStateDto {
  @ApiProperty() id: number;
  @ApiProperty() companyId: number;
  @ApiProperty() createdById: number;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: string;
  @ApiProperty({ type: String, format: 'date-time' }) updatedAt: string;
}
export class ProductionPageDto {
  @ApiProperty({ type: [ProductionRecordDto] }) items: ProductionRecordDto[];
  @ApiProperty() total: number;
  @ApiProperty() page: number;
  @ApiProperty() limit: number;
}
export class ProductionMutationResponseDto {
  @ApiProperty({ type: ProductionRecordDto }) record: ProductionRecordDto;
  @ApiProperty() auditId: number;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  undoUntil: string | null;
  @ApiProperty({
    description: 'Aynı requestId için yeni kayıt açılmadan dönen cevap',
  })
  replayed: boolean;
}
export class ProductionAuditDto {
  @ApiProperty() id: number;
  @ApiProperty() companyId: number;
  @ApiProperty() recordId: number;
  @ApiProperty() actorId: number;
  @ApiProperty({ type: String, nullable: true, example: 'Ayşe Yılmaz' })
  actorName: string | null;
  @ApiProperty({ enum: ProductionAuditAction }) action: ProductionAuditAction;
  @ApiProperty() reason: string;
  @ApiProperty({ type: ProductionStateDto, nullable: true })
  beforeState: ProductionStateDto | null;
  @ApiProperty({ type: ProductionStateDto }) afterState: ProductionStateDto;
  @ApiProperty({ type: Number, nullable: true }) undoOfId: number | null;
  @ApiProperty({ type: Number, nullable: true }) undoneByEventId: number | null;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  undoUntil: string | null;
  @ApiProperty() canUndo: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: string;
}
export class ProductionAuditPageDto {
  @ApiProperty({ type: [ProductionAuditDto] }) items: ProductionAuditDto[];
  @ApiProperty() total: number;
  @ApiProperty() page: number;
  @ApiProperty() limit: number;
}
