import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { StatusDto } from '../../common/dto/status.dto';
import { IdPipe } from '../../common/pipes/id.pipe';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateUserDto } from '../users/dto/create-user.dto';
import { CreatedUserResponseDto } from '../users/dto/user-response.dto';
import { PasswordLinkResponseDto } from '../users/dto/update-user.dto';
import { UserRole } from '../users/enums/user-role.enum';
import { UsersService } from '../users/users.service';
import { CompaniesService } from './companies.service';
import { CompaniesPageDto } from './dto/companies-page.dto';
import { CompanyResponseDto } from './dto/company-response.dto';
import { CreateCompanyDto } from './dto/create-company.dto';
import {
  ApproveCompanyDto,
  CompaniesListQueryDto,
  CompanySubscriptionDto,
  RejectCompanyDto,
} from './dto/company-subscription.dto';

@ApiTags('System companies')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@ApiBadRequestResponse()
@Roles(UserRole.SYSTEM_ADMIN)
@Controller('system/companies')
export class SystemCompaniesController {
  constructor(
    private readonly companies: CompaniesService,
    private readonly users: UsersService,
  ) {}
  @Post()
  @ApiOperation({ summary: 'Systemadmin: şirket oluştur' })
  @ApiCreatedResponse({ type: CompanyResponseDto })
  create(@Body() dto: CreateCompanyDto) {
    return this.companies.create(dto.name);
  }

  @Get()
  @ApiOperation({ summary: 'Systemadmin: şirketleri sayfalı listele' })
  @ApiOkResponse({ type: CompaniesPageDto })
  list(@Query() query: CompaniesListQueryDto) {
    return this.companies.list(query);
  }

  @Get(':companyId')
  @ApiOperation({ summary: 'Systemadmin: şirket detayı' })
  @ApiOkResponse({ type: CompanyResponseDto })
  @ApiNotFoundResponse()
  get(@Param('companyId', IdPipe) id: number) {
    return this.companies.get(id);
  }

  @Patch(':companyId')
  @ApiOperation({ summary: 'Systemadmin: şirket adını güncelle' })
  @ApiOkResponse({ type: CompanyResponseDto })
  @ApiNotFoundResponse()
  update(
    @Param('companyId', IdPipe) id: number,
    @Body() dto: CreateCompanyDto,
  ) {
    return this.companies.update(id, dto.name);
  }

  @Patch(':companyId/status')
  @ApiOperation({
    summary:
      'Şirketi aktifleştir/pasifleştir; pasifleştirmede şirket oturumlarını iptal et',
  })
  @ApiOkResponse({ type: CompanyResponseDto })
  @ApiNotFoundResponse()
  status(@Param('companyId', IdPipe) id: number, @Body() dto: StatusDto) {
    return this.companies.setStatus(id, dto.isActive);
  }

  @Post(':companyId/admins')
  @ApiOperation({
    summary: 'Systemadmin: aktif şirket için companyadmin oluştur',
  })
  @ApiCreatedResponse({ type: CreatedUserResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  admin(
    @Param('companyId', IdPipe) companyId: number,
    @Body() dto: CreateUserDto,
  ) {
    return this.users.create(companyId, UserRole.COMPANY_ADMIN, dto);
  }

  @Post(':companyId/admins/:userId/password-link')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Systemadmin: şirket yöneticisine 24 saat geçerli şifre belirleme bağlantısı gönder',
  })
  @ApiOkResponse({ type: PasswordLinkResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  adminPasswordLink(
    @Param('companyId', IdPipe) companyId: number,
    @Param('userId', IdPipe) id: number,
  ) {
    return this.users.sendPasswordLink(companyId, id, UserRole.COMPANY_ADMIN);
  }

  @Post(':companyId/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Systemadmin: kendi kendine kayıt olan şirketi onayla; deneme süresi başlar, yöneticiye e-posta gider',
  })
  @ApiOkResponse({ type: CompanyResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  approve(
    @Param('companyId', IdPipe) id: number,
    @Body() dto: ApproveCompanyDto,
  ) {
    return this.companies.approve(id, dto.trialDays);
  }

  @Post(':companyId/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Systemadmin: başvuruyu reddet; başvurana e-posta gider',
  })
  @ApiOkResponse({ type: CompanyResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  reject(
    @Param('companyId', IdPipe) id: number,
    @Body() dto: RejectCompanyDto,
  ) {
    return this.companies.reject(id, dto.reason);
  }

  @Patch(':companyId/subscription')
  @ApiOperation({
    summary:
      'Systemadmin: abonelik planını ve son gününü ayarla (ödeme elle takip edilir)',
  })
  @ApiOkResponse({ type: CompanyResponseDto })
  @ApiNotFoundResponse()
  subscription(
    @Param('companyId', IdPipe) id: number,
    @Body() dto: CompanySubscriptionDto,
  ) {
    return this.companies.setSubscription(id, dto);
  }
}
