import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'admin@example.com' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Geçerli bir e-posta adresi girin.' })
  @MaxLength(254)
  email: string;

  @ApiProperty({ format: 'password', minLength: 1, maxLength: 128 })
  @IsString({ message: 'Şifre metin olmalı.' })
  @Length(1, 128, { message: 'Şifre 1–128 karakter olmalı.' })
  password: string;

  @ApiProperty({
    required: false,
    default: false,
    description:
      'Bu cihazda oturum açık kalsın: 30 gün hareketsizlik / en fazla 90 gün. Yoksa 8 saat / en fazla 24 saat.',
  })
  @IsOptional()
  @IsBoolean({ message: 'rememberMe true veya false olmalı.' })
  rememberMe?: boolean;
}
