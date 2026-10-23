import { ApiProperty } from '@nestjs/swagger';
export class DailyReportResponseDto {
  @ApiProperty({ example: '2026-10-23', format: 'date' }) date: string;
  @ApiProperty() companyId: number;
  @ApiProperty({ description: 'Silinmemiş üretim kaydı sayısı' })
  recordCount: number;
  @ApiProperty({
    description:
      'Kayıtlarda yer alan farklı bant sayısı; tanımların güncel aktifliği dikkate alınmaz',
  })
  productionLineCount: number;
  @ApiProperty() workerCount: number;
  @ApiProperty() operationCount: number;
  @ApiProperty() productCount: number;
  @ApiProperty({
    description: 'Bütün operasyonlarda bildirilen toplam işlem adedi',
    example: 200,
  })
  operationQuantity: number;
  @ApiProperty({
    description:
      'Kayıt anındaki son operasyonda bildirilen bitmiş adet; tekil fiziksel ürün takibi değildir',
    example: 100,
  })
  finishedQuantity: number;
  @ApiProperty({ description: 'Son operasyon bilgisi eksik kayıt sayısı' })
  unclassifiedRecordCount: number;
  @ApiProperty({
    description: 'Son operasyon bilgisi eksik kayıtların işlem adedi',
  })
  unclassifiedOperationQuantity: number;
  @ApiProperty({
    enum: ['complete', 'partial'],
    description:
      'partial ise bitmiş ürün hesabı eksiktir; sıfır sonucu kesin sıfır üretim anlamına gelmez',
  })
  completionCoverage: 'complete' | 'partial';
}
