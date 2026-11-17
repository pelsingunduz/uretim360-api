import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { randomBytes } from 'node:crypto';
import type { Response } from 'express';
import { Public } from './decorators/public.decorator';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  ForgotPasswordResponseDto,
  ResetPasswordDto,
} from './dto/password.dto';
import {
  LoginLimitGuard,
  RefundLoginLimitOnSuccess,
} from './guards/login-limit.guard';
import { passwordResetPage } from './password-reset.page';
import { AccountSecurityService } from './services/account-security.service';
import type { AuthenticatedRequest } from './types/authenticated-request';

@ApiTags('Passwords')
@ApiBadRequestResponse()
@Controller('auth')
export class PasswordController {
  constructor(private readonly security: AccountSecurityService) {}
  @Post('change-password')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(LoginLimitGuard)
  @UseInterceptors(RefundLoginLimitOnSuccess)
  @ApiOperation({
    summary: 'Mevcut şifreyi doğrulayarak değiştir; bütün oturumları kapat',
  })
  @ApiNoContentResponse()
  @ApiUnauthorizedResponse()
  @ApiTooManyRequestsResponse()
  change(@Req() request: AuthenticatedRequest, @Body() dto: ChangePasswordDto) {
    return this.security.changePassword(request.user.id, dto);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(LoginLimitGuard)
  @ApiOperation({
    summary:
      'Şifre yenileme e-postası iste; hesap varlığından bağımsız genel yanıt döner',
  })
  @ApiOkResponse({ type: ForgotPasswordResponseDto })
  @ApiTooManyRequestsResponse()
  forgot(@Body() dto: ForgotPasswordDto) {
    return this.security.forgotPassword(dto.email);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(LoginLimitGuard)
  @UseInterceptors(RefundLoginLimitOnSuccess)
  @ApiOperation({
    summary:
      '15 dakikalık tek kullanımlık kodla şifreyi yenile; bütün oturumları kapat',
  })
  @ApiNoContentResponse()
  @ApiTooManyRequestsResponse()
  reset(@Body() dto: ResetPasswordDto) {
    return this.security.resetPassword(dto);
  }

  @Public()
  @Get('reset-password')
  @ApiProduces('text/html')
  @ApiOperation({ summary: 'E-postadaki bağlantı için şifre yenileme formu' })
  @ApiOkResponse({
    description: 'Şifre yenileme sayfası',
    schema: { type: 'string' },
  })
  page(@Query('token') token: string, @Res() response: Response) {
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token))
      throw new BadRequestException('Geçerli şifre yenileme kodu gerekli.');
    const nonce = randomBytes(16).toString('base64');
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader(
      'Content-Security-Policy',
      `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`,
    );
    response.type('html').send(passwordResetPage(token, nonce));
  }
}
