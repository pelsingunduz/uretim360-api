import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';
// DTO = isteğin kabul edilen biçimi. Burada yeni işçi için yalnızca name bekleniyor.
// ApiProperty Swagger açıklamasıdır; IsString ve Length gerçek doğrulama kurallarıdır.
export class CreateWorkerDto {
  @ApiProperty({ example: 'Ali Yılmaz', maxLength: 150 })
  // Baş ve sondaki boşlukları temizle: "  Ali  " -> "Ali". Ardından uzunluk kontrol edilir.
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 150)
  name: string;
}
