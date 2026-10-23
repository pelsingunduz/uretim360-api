import { ApiProperty } from '@nestjs/swagger';
import { IsDateOnly } from '../../../common/validation/date-only.validator';
export class DailyReportQueryDto {
  @ApiProperty({
    example: '2026-10-23',
    description:
      'Zorunlu üretim günü (YYYY-MM-DD); gece aralığı başlangıç gününe dahildir.',
  })
  @IsDateOnly()
  date: string;
}
