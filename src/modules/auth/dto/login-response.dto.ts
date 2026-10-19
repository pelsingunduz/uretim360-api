import { ApiProperty } from '@nestjs/swagger';

export class LoginResponseDto {
  @ApiProperty({
    description: 'Sonraki isteklerde kullanılacak rastgele oturum token’ı.',
  })
  accessToken: string;

  @ApiProperty({ enum: ['Bearer'] })
  tokenType: 'Bearer';

  @ApiProperty({
    example: 28800,
    description: 'Token geçerlilik süresi, saniye.',
  })
  expiresIn: number;

  @ApiProperty({ type: String, format: 'date-time' })
  expiresAt: string;
}
