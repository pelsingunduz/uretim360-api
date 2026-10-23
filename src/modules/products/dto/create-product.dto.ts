import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsString, Length, Max, Min, ValidateIf } from 'class-validator';
export class CreateProductDto {
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description:
      'Ürünü tamamlayan operasyon. Aynı şirkete ait ve aktif olmalı. null ile kaldırılır; geçmiş kayıtlar değişmez.',
  })
  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  finalOperationId?: number | null;
  @ApiProperty({ example: 'Tişört', maxLength: 150 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 150)
  name: string;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'TSH-001',
    maxLength: 60,
  })
  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() || null : value,
  )
  @IsString()
  @Length(1, 60)
  code?: string | null;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'NAVY',
    maxLength: 60,
  })
  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @IsString()
  @Length(1, 60)
  colorCode?: string | null;
}
