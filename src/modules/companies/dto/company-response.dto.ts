import { ApiProperty } from '@nestjs/swagger';

export class CompanyAdminSummaryDto {
  @ApiProperty() id: number;
  @ApiProperty() name: string;
  @ApiProperty() email: string;
  @ApiProperty() isActive: boolean;
}
export class CompanyResponseDto {
  @ApiProperty() id: number;
  @ApiProperty() name: string;
  @ApiProperty() isActive: boolean;
  @ApiProperty({
    type: [CompanyAdminSummaryDto],
    required: false,
    description: 'Yalnızca sistem yöneticisi şirket listesinde döner',
  })
  admins?: CompanyAdminSummaryDto[];
}
