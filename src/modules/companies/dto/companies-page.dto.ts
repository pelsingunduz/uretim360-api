import { ApiProperty } from '@nestjs/swagger';
import { CompanyResponseDto } from './company-response.dto';
export class CompaniesPageDto {
  @ApiProperty({ type: [CompanyResponseDto] }) items: CompanyResponseDto[];
  @ApiProperty() total: number;
  @ApiProperty() page: number;
  @ApiProperty() limit: number;
}
