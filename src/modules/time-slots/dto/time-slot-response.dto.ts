import { ApiProperty } from '@nestjs/swagger';
export class TimeSlotResponseDto {
  @ApiProperty() id: number;
  @ApiProperty() companyId: number;
  @ApiProperty() name: string;
  @ApiProperty({ example: '08:00' }) startTime: string;
  @ApiProperty({ example: '09:00' }) endTime: string;
  @ApiProperty({ description: 'Bitiş ertesi güne taşıyorsa true' })
  crossesMidnight: boolean;
  @ApiProperty() isActive: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updatedAt: Date;
}
export class TimeSlotsPageDto {
  @ApiProperty({ type: [TimeSlotResponseDto] }) items: TimeSlotResponseDto[];
  @ApiProperty() total: number;
  @ApiProperty() page: number;
  @ApiProperty() limit: number;
}
