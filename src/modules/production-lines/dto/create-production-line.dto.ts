import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length, ValidateIf, Matches } from 'class-validator';
export class CreateProductionLineDto {
  @ApiProperty({ example: 'Bant A', maxLength: 150 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 150)
  name: string;
  @ApiPropertyOptional({ example: '#3A5A9C' })
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toUpperCase() : value,
  )
  @Matches(/^#[a-fA-F0-9]{6}$/)
  color?: string;
}
