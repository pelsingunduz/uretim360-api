import {
  Body,
  Controller,
  Get,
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
import { UserRole } from '../users/enums/user-role.enum';
import { CreateOperationDto } from './dto/create-operation.dto';
import { UpdateOperationDto } from './dto/update-operation.dto';
import {
  OperationResponseDto,
  OperationsPageDto,
} from './dto/operation-response.dto';
import { OperationsService } from './operations.service';

@ApiTags('Operasyonlar')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@ApiBadRequestResponse()
@CompanyScoped()
@Roles(UserRole.COMPANY_ADMIN, UserRole.EMPLOYER)
@Controller('company/operations')
export class OperationsController {
  constructor(private readonly service: OperationsService) {}
  @Post()
  @Roles(UserRole.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Operasyonlar: yeni tanım oluştur (companyadmin)' })
  @ApiCreatedResponse({ type: OperationResponseDto })
  @ApiConflictResponse()
  @ApiNotFoundResponse()
  create(
    @CurrentCompanyId() companyId: number,
    @Body() dto: CreateOperationDto,
  ) {
    return this.service.create(companyId, dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Operasyonlar: listele; employer yalnızca aktif kayıtları görür',
  })
  @ApiOkResponse({ type: OperationsPageDto })
  list(
    @CurrentCompanyId() companyId: number,
    @Req() request: AuthenticatedRequest,
    @Query() query: ListQueryDto,
  ) {
    return this.service.list(companyId, request.user.role, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Operasyonlar: kendi şirketindeki tanımı getir' })
  @ApiOkResponse({ type: OperationResponseDto })
  @ApiNotFoundResponse()
  get(
    @CurrentCompanyId() companyId: number,
    @Param('id', IdPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.get(companyId, id, request.user.role);
  }

  @Patch(':id')
  @Roles(UserRole.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Operasyonlar: tanımı güncelle (companyadmin)' })
  @ApiOkResponse({ type: OperationResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  update(
    @CurrentCompanyId() companyId: number,
    @Param('id', IdPipe) id: number,
    @Body() dto: UpdateOperationDto,
  ) {
    return this.service.update(companyId, id, dto);
  }

  @Patch(':id/status')
  @Roles(UserRole.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Operasyonlar: aktif/pasif yap (companyadmin)' })
  @ApiOkResponse({ type: OperationResponseDto })
  @ApiNotFoundResponse()
  status(
    @CurrentCompanyId() companyId: number,
    @Param('id', IdPipe) id: number,
    @Body() dto: StatusDto,
  ) {
    return this.service.setStatus(companyId, id, dto.isActive);
  }
}
