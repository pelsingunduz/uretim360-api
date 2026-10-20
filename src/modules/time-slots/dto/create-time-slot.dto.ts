import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length, Matches } from 'class-validator';
export class CreateTimeSlotDto {
  @ApiProperty({ example: 'Sabah 1', maxLength: 150 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 150)
  name: string;
  @ApiProperty({ example: '08:00', pattern: '^([01][0-9]|2[0-3]):[0-5][0-9]$' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  startTime: string;
  @ApiProperty({ example: '09:00', pattern: '^([01][0-9]|2[0-3]):[0-5][0-9]$' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  endTime: string;
}
