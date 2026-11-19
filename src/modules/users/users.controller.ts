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
  Req,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ListQueryDto } from '../../common/dto/list-query.dto';
import { StatusDto } from '../../common/dto/status.dto';
import { IdPipe } from '../../common/pipes/id.pipe';
import {
  CompanyScoped,
  CurrentCompanyId,
} from '../auth/decorators/company-scoped.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedRequest } from '../auth/types/authenticated-request';
import { CreateUserDto } from './dto/create-user.dto';
import {
  PasswordLinkResponseDto,
  SetPasswordDto,
  UpdateProfileDto,
  UpdateUserDto,
} from './dto/update-user.dto';
import {
  UserResponseDto,
  CreatedUserResponseDto,
  UsersPageDto,
} from './dto/user-response.dto';
import { UserRole } from './enums/user-role.enum';
import { UsersService } from './users.service';

@ApiTags('Company users')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@ApiBadRequestResponse()
@CompanyScoped()
@Roles(UserRole.COMPANY_ADMIN)
@Controller('company/users')
export class UsersController {
  constructor(private readonly users: UsersService) {}
  @Post()
  @ApiOperation({ summary: 'Kendi şirketinde employer oluştur' })
  @ApiCreatedResponse({ type: CreatedUserResponseDto })
  @ApiConflictResponse()
  @ApiNotFoundResponse()
  create(@CurrentCompanyId() companyId: number, @Body() dto: CreateUserDto) {
    return this.users.create(companyId, UserRole.EMPLOYER, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Kendi şirketinin kullanıcılarını sayfalı listele' })
  @ApiOkResponse({ type: UsersPageDto })
  list(@CurrentCompanyId() companyId: number, @Query() query: ListQueryDto) {
    return this.users.list(companyId, query);
  }

  @Get(':userId')
  @ApiOperation({ summary: 'Kendi şirketindeki kullanıcıyı getir' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiNotFoundResponse()
  get(
    @CurrentCompanyId() companyId: number,
    @Param('userId', IdPipe) id: number,
  ) {
    return this.users.get(companyId, id);
  }

  @Patch(':userId')
  @ApiOperation({
    summary: 'Kendi şirketindeki employer adını/e-postasını güncelle',
  })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiConflictResponse()
  @ApiNotFoundResponse()
  update(
    @CurrentCompanyId() companyId: number,
    @Param('userId', IdPipe) id: number,
    @Body() dto: UpdateUserDto,
  ) {
    return this.users.updateEmployer(companyId, id, dto);
  }

  @Patch(':userId/status')
  @ApiOperation({
    summary:
      'Employer hesabını aktifleştir/pasifleştir; pasifleştirmede oturumları iptal et',
  })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiNotFoundResponse()
  status(
    @CurrentCompanyId() companyId: number,
    @Param('userId', IdPipe) id: number,
    @Body() dto: StatusDto,
  ) {
    return this.users.setEmployerStatus(companyId, id, dto.isActive);
  }

  @Post(':userId/password-link')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Çalışana 24 saat geçerli şifre belirleme bağlantısı e-postası gönder',
  })
  @ApiOkResponse({ type: PasswordLinkResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  passwordLink(
    @CurrentCompanyId() companyId: number,
    @Param('userId', IdPipe) id: number,
  ) {
    return this.users.sendPasswordLink(companyId, id, UserRole.EMPLOYER);
  }

  @Patch(':userId/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary:
      'Çalışana geçici şifre ver; açık oturumları ve bekleyen bağlantıları iptal et',
  })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  async setPassword(
    @CurrentCompanyId() companyId: number,
    @Param('userId', IdPipe) id: number,
    @Body() dto: SetPasswordDto,
  ): Promise<void> {
    await this.users.setEmployerPassword(companyId, id, dto.password);
  }
}

@ApiTags('Profile')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiBadRequestResponse()
@Controller('users')
export class ProfileController {
  constructor(private readonly users: UsersService) {}
  @Patch('me')
  @ApiOperation({ summary: 'Kendi profil adını güncelle' })
  @ApiOkResponse({ type: UserResponseDto })
  update(@Req() request: AuthenticatedRequest, @Body() dto: UpdateProfileDto) {
    return this.users.updateProfile(request.user.id, dto.name);
  }
}
