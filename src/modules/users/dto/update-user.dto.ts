import { ApiProperty, PartialType, PickType } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';
import { CreateUserDto } from './create-user.dto';
export class UpdateUserDto extends PartialType(
  PickType(CreateUserDto, ['name', 'email'] as const),
  { skipNullProperties: false },
) {}
export class UpdateProfileDto extends PickType(CreateUserDto, [
  'name',
] as const) {}

// Yöneticinin çalışana verdiği geçici şifre; çalışan girişten sonra Profil'den değiştirebilir.
export class SetPasswordDto {
  @ApiProperty({ format: 'password', minLength: 12, maxLength: 128 })
  @IsString()
  @Length(12, 128)
  password: string;
}
// Şifre bağlantısı gönderildiğinde dönen yanıt.
export class PasswordLinkResponseDto {
  @ApiProperty() sent: boolean;
  @ApiProperty({ example: 'ali@example.com' }) email: string;
}
