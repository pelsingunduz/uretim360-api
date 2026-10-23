import { ApiPropertyOptional, PickType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, Max, Min, ValidateIf } from 'class-validator';
import { ListProductionRecordsDto } from './list-production-records.dto';
import { ProductionAuditAction } from '../enums/production-audit-action.enum';
export class ListProductionAuditDto extends PickType(ListProductionRecordsDto, [
  'page',
  'limit',
] as const) {
  @ApiPropertyOptional()
  @ValidateIf((_o, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  recordId?: number;
  @ApiPropertyOptional()
  @ValidateIf((_o, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  actorId?: number;
  @ApiPropertyOptional({ enum: ProductionAuditAction })
  @ValidateIf((_o, value) => value !== undefined)
  @IsEnum(ProductionAuditAction)
  action?: ProductionAuditAction;
}
