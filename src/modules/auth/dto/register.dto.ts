import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  Equals,
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

// Herkese açık kayıt formu: şirket + o şirketin yöneticisi. Sistem yöneticisi onaylayana
// kadar şirket kapalı kalır.
export class RegisterDto {
  @ApiProperty({ example: 'Örnek Tekstil', maxLength: 150 })
  @Transform(trim)
  @IsString()
  @Length(1, 150, { message: 'Şirket adı 1–150 karakter olmalı.' })
  companyName: string;

  @ApiProperty({ example: 'Ayşe Yılmaz', maxLength: 100 })
  @Transform(trim)
  @IsString()
  @Length(1, 100, { message: 'Ad soyad 1–100 karakter olmalı.' })
  name: string;

  @ApiProperty({ example: 'ayse@ornektekstil.com' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Geçerli bir e-posta adresi girin.' })
  @MaxLength(254)
  email: string;

  @ApiPropertyOptional({ example: '0532 000 00 00', maxLength: 30 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Matches(/^[0-9+()\s-]{7,30}$/, {
    message: 'Telefon yalnızca rakam, boşluk, +, ( ) ve - içerebilir.',
  })
  phone?: string;

  @ApiProperty({ format: 'password', minLength: 12, maxLength: 128 })
  @IsString()
  @Length(12, 128, { message: 'Şifre en az 12 karakter olmalı.' })
  password: string;

  @ApiProperty({
    description:
      'KVKK Aydınlatma Metni okundu (aydınlatma, açık rıza değildir)',
  })
  @Equals(true, { message: 'KVKK Aydınlatma Metni’ni okuduğunuzu onaylayın.' })
  kvkkAcknowledged: boolean;
}

export class RegisterResponseDto {
  @ApiProperty({
    example:
      'Başvurunuz alındı. İncelendikten sonra size e-postayla haber vereceğiz.',
  })
  message: string;
}
