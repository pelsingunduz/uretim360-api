import { ApiProperty } from '@nestjs/swagger';
export class ProductResponseDto {
  @ApiProperty({ type: Number, nullable: true }) finalOperationId:
    number | null;
  @ApiProperty() id: number;
  @ApiProperty() companyId: number;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) code: string | null;
  @ApiProperty({ type: String, nullable: true }) colorCode: string | null;
  @ApiProperty() isActive: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updatedAt: Date;
}
export class ProductsPageDto {
  @ApiProperty({ type: [ProductResponseDto] }) items: ProductResponseDto[];
  @ApiProperty() total: number;
  @ApiProperty() page: number;
  @ApiProperty() limit: number;
}
