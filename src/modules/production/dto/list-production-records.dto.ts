import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { IsDateOnly } from '../../../common/validation/date-only.validator';
export class ListProductionRecordsDto {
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
  @ApiPropertyOptional({ example: '2026-10-01' })
  @ValidateIf((_o, value) => value !== undefined)
  @IsDateOnly()
  dateFrom?: string;
  @ApiPropertyOptional({ example: '2026-10-31' })
  @ValidateIf((_o, value) => value !== undefined)
  @IsDateOnly()
  dateTo?: string;
  @ApiPropertyOptional()
  @ValidateIf((_o, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  productionLineId?: number;
  @ApiPropertyOptional()
  @ValidateIf((_o, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  workerId?: number;
  @ApiPropertyOptional()
  @ValidateIf((_o, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  operationId?: number;
  @ApiPropertyOptional()
  @ValidateIf((_o, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  timeSlotId?: number;
  @ApiPropertyOptional()
  @ValidateIf((_o, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  productId?: number;
  @ApiPropertyOptional()
  @ValidateIf((_o, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  createdById?: number;
  @ApiPropertyOptional({ description: 'Kayıt anındaki tanım adlarında arar' })
  @ValidateIf((_o, value) => value !== undefined)
  @IsString()
  @MaxLength(100)
  search?: string;
  @ApiPropertyOptional({
    type: Boolean,
    default: false,
    description: 'Yalnızca companyadmin',
  })
  @ValidateIf((_o, value) => value !== undefined)
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  includeDeleted?: boolean;
}
