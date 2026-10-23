import {
  ApiProperty,
  IntersectionType,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsString, Length, Max, Min } from 'class-validator';
import { CreateProductionRecordDto } from './create-production-record.dto';
export class ProductionMutationDto {
  @ApiProperty({
    description: 'Ekranda görülen güncel kayıt sürümü',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2147483646)
  version: number;
  @ApiProperty({ description: 'Değişikliğin gerekçesi', maxLength: 500 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 500)
  reason: string;
}
class ProductionChangesDto extends PartialType(
  OmitType(CreateProductionRecordDto, ['requestId'] as const),
  { skipNullProperties: false },
) {}
export class UpdateProductionRecordDto extends IntersectionType(
  ProductionChangesDto,
  ProductionMutationDto,
) {}
