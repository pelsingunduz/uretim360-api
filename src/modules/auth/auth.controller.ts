import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiTooManyRequestsResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  LoginLimitGuard,
  RefundLoginLimitOnSuccess,
} from './guards/login-limit.guard';
import { Public } from './decorators/public.decorator';
import { CurrentUserDto } from './dto/current-user.dto';
import type { AuthenticatedRequest } from './types/authenticated-request';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { LoginResponseDto } from './dto/login-response.dto';
import { RegisterDto, RegisterResponseDto } from './dto/register.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @UseGuards(LoginLimitGuard)
  @UseInterceptors(RefundLoginLimitOnSuccess)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Giriş yap ve oturum token’ı al',
    description: 'Doğru bilgilerle 8 saat geçerli bearer token oluşturur.',
  })
  @ApiBadRequestResponse({ description: 'E-posta veya şifre biçimi geçersiz.' })
  @ApiUnauthorizedResponse({
    description: 'Bilgiler hatalı veya hesap/şirket pasif.',
  })
  @ApiTooManyRequestsResponse({
    description:
      'IP başına 15 dakikada en fazla 20 başarısız giriş denemesi (başarılı girişler sayılmaz). Retry-After başlığını bekleyin.',
  })
  @ApiOkResponse({ type: LoginResponseDto })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public()
  @Post('register')
  // Her kayıt denemesi IP başına sayılır (15 dakikada 20); başarılı olanlar iade edilmez.
  @UseGuards(LoginLimitGuard)
  @ApiOperation({
    summary:
      'Herkese açık kayıt: şirket ve yönetici hesabı oluşturur; sistem yöneticisi onaylayana kadar giriş yapılamaz',
  })
  @ApiCreatedResponse({ type: RegisterResponseDto })
  @ApiConflictResponse({ description: 'Bu e-posta ile hesap zaten var.' })
  @ApiTooManyRequestsResponse()
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Giriş yapan kullanıcının bilgilerini getir' })
  @ApiOkResponse({ type: CurrentUserDto })
  @ApiUnauthorizedResponse({
    description: 'Token eksik, geçersiz veya süresi dolmuş.',
  })
  me(@Req() request: AuthenticatedRequest): CurrentUserDto {
    return request.user;
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Mevcut oturumu kapat' })
  @ApiNoContentResponse({
    description: 'Oturum kapatıldı; bu token artık kullanılamaz.',
  })
  @ApiUnauthorizedResponse({
    description: 'Token eksik, geçersiz veya süresi dolmuş.',
  })
  logout(@Req() request: AuthenticatedRequest): Promise<void> {
    return this.authService.logout(request.sessionId, request.user.id);
  }
}
