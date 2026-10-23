import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { IsDateOnly } from '../../../common/validation/date-only.validator';
export class CreateProductionRecordDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Her yeni kayıt için yeni UUID v4; aynı isteği tekrar gönderirken aynı değeri kullanın.',
  })
  @IsUUID('4')
  requestId: string;
  @ApiProperty({
    example: '2026-10-23',
    description: 'Üretimin başladığı yerel takvim günü',
  })
  @IsDateOnly()
  productionDate: string;
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) productionLineId: number;
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) workerId: number;
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) operationId: number;
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) timeSlotId: number;
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) productId: number;
  @ApiProperty({ example: 100, minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  quantity: number;
  @ApiPropertyOptional({ maxLength: 500 })
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(500)
  note?: string;
}
