import { ApiProperty } from '@nestjs/swagger';
export class ProductionLineResponseDto {
  @ApiProperty() id: number;
  @ApiProperty() companyId: number;
  @ApiProperty() name: string;
  @ApiProperty({ example: '#3A5A9C' }) color: string;
  @ApiProperty() isActive: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updatedAt: Date;
}
export class ProductionLinesPageDto {
  @ApiProperty({ type: [ProductionLineResponseDto] })
  items: ProductionLineResponseDto[];
  @ApiProperty() total: number;
  @ApiProperty() page: number;
  @ApiProperty() limit: number;
}
