import { ApiProperty } from '@nestjs/swagger';
import { CurrentUserDto } from '../../auth/dto/current-user.dto';
export class UserResponseDto extends CurrentUserDto {
  @ApiProperty() isActive: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updatedAt: Date;
}
export class CreatedUserResponseDto extends UserResponseDto {
  @ApiProperty({
    required: false,
    description:
      'Şifre verilmeden oluşturulduysa davet e-postasının gönderilip gönderilemediği',
  })
  invitationSent?: boolean;
}
export class UsersPageDto {
  @ApiProperty({ type: [UserResponseDto] }) items: UserResponseDto[];
  @ApiProperty() total: number;
  @ApiProperty() page: number;
  @ApiProperty() limit: number;
}
