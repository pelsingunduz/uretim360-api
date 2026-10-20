import { ApiProperty, PickType } from '@nestjs/swagger';
import { IsString, Length, Matches } from 'class-validator';
import { LoginDto } from './login.dto';
export class ForgotPasswordDto extends PickType(LoginDto, ['email'] as const) {}
export class ChangePasswordDto {
  @ApiProperty({ format: 'password' })
  @IsString()
  @Length(1, 128)
  currentPassword: string;
  @ApiProperty({ format: 'password', minLength: 12, maxLength: 128 })
  @IsString()
  @Length(12, 128)
  newPassword: string;
}
export class ResetPasswordDto {
  @ApiProperty({
    description: 'E-postadaki tek kullanımlık kod',
    minLength: 64,
    maxLength: 64,
  })
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  token: string;
  @ApiProperty({ format: 'password', minLength: 12, maxLength: 128 })
  @IsString()
  @Length(12, 128)
  newPassword: string;
}
export class ForgotPasswordResponseDto {
  @ApiProperty({
    example: 'Hesap uygunsa şifre yenileme e-postası gönderilecektir.',
  })
  message: string;
}
