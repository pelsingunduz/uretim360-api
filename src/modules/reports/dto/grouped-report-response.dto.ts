import { ApiProperty, PickType } from '@nestjs/swagger';
import { DailyReportResponseDto } from './daily-report-response.dto';
import { ReportGroupBy } from './grouped-report-query.dto';
export class GroupedReportRowDto extends PickType(DailyReportResponseDto, [
  'recordCount',
  'operationQuantity',
  'finishedQuantity',
  'unclassifiedRecordCount',
  'unclassifiedOperationQuantity',
  'completionCoverage',
] as const) {
  @ApiProperty() id: number;
  @ApiProperty({
    description:
      'Tanımın güncel adı; hesaplamalar kaydın tarihsel son operasyonunu kullanır.',
  })
  name: string;
}
export class GroupedReportResponseDto {
  @ApiProperty() dateFrom: string;
  @ApiProperty() dateTo: string;
  @ApiProperty({ enum: ReportGroupBy }) groupBy: ReportGroupBy;
  @ApiProperty({ type: [GroupedReportRowDto] }) items: GroupedReportRowDto[];
  @ApiProperty() page: number;
  @ApiProperty() limit: number;
  @ApiProperty() hasMore: boolean;
}
