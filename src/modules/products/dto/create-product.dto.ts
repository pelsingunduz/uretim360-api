import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length, ValidateIf } from 'class-validator';
export class CreateProductDto {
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
