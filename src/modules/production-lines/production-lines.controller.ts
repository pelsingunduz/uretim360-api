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
import { CreateProductionLineDto } from './dto/create-production-line.dto';
import { UpdateProductionLineDto } from './dto/update-production-line.dto';
import {
  ProductionLineResponseDto,
  ProductionLinesPageDto,
} from './dto/production-line-response.dto';
import { ProductionLinesService } from './production-lines.service';

@ApiTags('Bantlar')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@ApiBadRequestResponse()
@CompanyScoped()
@Roles(UserRole.COMPANY_ADMIN, UserRole.EMPLOYER)
@Controller('company/production-lines')
export class ProductionLinesController {
  constructor(private readonly service: ProductionLinesService) {}
  @Post()
  @Roles(UserRole.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Bantlar: yeni tanım oluştur (companyadmin)' })
  @ApiCreatedResponse({ type: ProductionLineResponseDto })
  @ApiConflictResponse()
  @ApiNotFoundResponse()
  create(
    @CurrentCompanyId() companyId: number,
    @Body() dto: CreateProductionLineDto,
  ) {
    return this.service.create(companyId, dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Bantlar: listele; employer yalnızca aktif kayıtları görür',
  })
  @ApiOkResponse({ type: ProductionLinesPageDto })
  list(
    @CurrentCompanyId() companyId: number,
    @Req() request: AuthenticatedRequest,
    @Query() query: ListQueryDto,
  ) {
    return this.service.list(companyId, request.user.role, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Bantlar: kendi şirketindeki tanımı getir' })
  @ApiOkResponse({ type: ProductionLineResponseDto })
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
  @ApiOperation({ summary: 'Bantlar: tanımı güncelle (companyadmin)' })
  @ApiOkResponse({ type: ProductionLineResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  update(
    @CurrentCompanyId() companyId: number,
    @Param('id', IdPipe) id: number,
    @Body() dto: UpdateProductionLineDto,
  ) {
    return this.service.update(companyId, id, dto);
  }

  @Patch(':id/status')
  @Roles(UserRole.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Bantlar: aktif/pasif yap (companyadmin)' })
  @ApiOkResponse({ type: ProductionLineResponseDto })
  @ApiNotFoundResponse()
  status(
    @CurrentCompanyId() companyId: number,
    @Param('id', IdPipe) id: number,
    @Body() dto: StatusDto,
  ) {
    return this.service.setStatus(companyId, id, dto.isActive);
  }
}
