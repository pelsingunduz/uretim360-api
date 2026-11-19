import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
export class CreateUserDto {
  @ApiProperty({ example: 'Ali Yılmaz', maxLength: 100 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 100)
  name: string;

  @ApiProperty({ example: 'ali@example.com' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email: string;

  @ApiProperty({
    format: 'password',
    minLength: 12,
    maxLength: 128,
    required: false,
    description:
      'Boş bırakılırsa kullanıcıya 72 saat geçerli "şifreni belirle" davet e-postası gönderilir.',
  })
  @IsOptional()
  @IsString()
  @Length(12, 128)
  password?: string;
}
