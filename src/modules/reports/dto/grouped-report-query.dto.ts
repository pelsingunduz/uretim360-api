import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, Max, Min, ValidateIf } from 'class-validator';
import { IsDateOnly } from '../../../common/validation/date-only.validator';
export enum ReportGroupBy {
  LINE = 'productionLine',
  WORKER = 'worker',
  PRODUCT = 'product',
  OPERATION = 'operation',
}
export class GroupedReportQueryDto {
  @ApiProperty({ example: '2026-10-01' }) @IsDateOnly() dateFrom: string;
  @ApiProperty({ example: '2026-10-31' }) @IsDateOnly() dateTo: string;
  @ApiProperty({ enum: ReportGroupBy })
  @IsEnum(ReportGroupBy)
  groupBy: ReportGroupBy;
  @ApiPropertyOptional()
  @ValidateIf((_o, v) => v !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  productionLineId?: number;
  @ApiPropertyOptional()
  @ValidateIf((_o, v) => v !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  workerId?: number;
  @ApiPropertyOptional()
  @ValidateIf((_o, v) => v !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  productId?: number;
  @ApiPropertyOptional()
  @ValidateIf((_o, v) => v !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  operationId?: number;
  @ApiPropertyOptional()
  @ValidateIf((_o, v) => v !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  timeSlotId?: number;
  @ApiPropertyOptional({ default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000000)
  page = 1;
  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}
export class ExportReportQueryDto extends OmitType(GroupedReportQueryDto, [
  'page',
  'limit',
] as const) {}
