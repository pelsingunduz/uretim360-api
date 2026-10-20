import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';
export class StatusDto {
  @ApiProperty({ example: false })
  @IsBoolean()
  isActive: boolean;
}
