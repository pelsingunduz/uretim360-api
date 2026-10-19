import { ApiProperty } from '@nestjs/swagger';

export class CompanyResponseDto {
  @ApiProperty() id: number;
  @ApiProperty() name: string;
  @ApiProperty() isActive: boolean;
}
