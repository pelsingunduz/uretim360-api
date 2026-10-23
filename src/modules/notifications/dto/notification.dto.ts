import { ApiProperty, ApiPropertyOptional, PickType } from '@nestjs/swagger';
import { IsBoolean, IsEnum, Matches, ValidateIf } from 'class-validator';
import { ListQueryDto } from '../../../common/dto/list-query.dto';
import { NotificationJobStatus } from '../enums/notification-job-status.enum';
export class UpdateNotificationPreferenceDto {
  @ApiPropertyOptional({
    description:
      'Günlük otomatik e-posta ve elle istenen rapor e-postalarını açar; varsayılan kapalı.',
  })
  @ValidateIf((_o, v) => v !== undefined)
  @IsBoolean()
  dailyEmailEnabled?: boolean;
  @ApiPropertyOptional({
    example: '18:00',
    description:
      'Europe/Istanbul saat diliminde HH:mm; bugünün özeti bu saatten sonra kuyruğa alınır.',
  })
  @ValidateIf((_o, v) => v !== undefined)
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  dailyEmailTime?: string;
}
export class NotificationPreferenceDto {
  @ApiProperty() dailyEmailEnabled: boolean;
  @ApiProperty({ example: '18:00' }) dailyEmailTime: string;
  @ApiProperty({ example: 'Europe/Istanbul' }) timeZone: string;
}
export class ListNotificationJobsDto extends PickType(ListQueryDto, [
  'page',
  'limit',
] as const) {
  @ApiPropertyOptional({ enum: NotificationJobStatus })
  @ValidateIf((_o, v) => v !== undefined)
  @IsEnum(NotificationJobStatus)
  status?: NotificationJobStatus;
}
export class NotificationJobDto {
  @ApiProperty() id: number;
  @ApiProperty() reportDate: string;
  @ApiProperty({ enum: NotificationJobStatus }) status: NotificationJobStatus;
  @ApiProperty() attempts: number;
  @ApiProperty({ format: 'date-time' }) nextAttemptAt: string;
  @ApiProperty({ type: String, nullable: true }) lastErrorCode: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' }) sentAt:
    string | null;
  @ApiProperty({ format: 'date-time' }) createdAt: string;
}
export class NotificationJobsPageDto {
  @ApiProperty({ type: [NotificationJobDto] }) items: NotificationJobDto[];
  @ApiProperty() total: number;
  @ApiProperty() page: number;
  @ApiProperty() limit: number;
}
