import {
  Body,
  Controller,
  Delete,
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
import { IdPipe } from '../../common/pipes/id.pipe';
import {
  CompanyScoped,
  CurrentCompanyId,
} from '../auth/decorators/company-scoped.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedRequest } from '../auth/types/authenticated-request';
import { UserRole } from '../users/enums/user-role.enum';
import { CreateProductionRecordDto } from './dto/create-production-record.dto';
import { ListProductionRecordsDto } from './dto/list-production-records.dto';
import {
  ProductionMutationDto,
  UpdateProductionRecordDto,
} from './dto/production-mutation.dto';
import {
  ProductionMutationResponseDto,
  ProductionPageDto,
  ProductionRecordDto,
} from './dto/production-response.dto';
import { ProductionService } from './production.service';
@ApiTags('Üretim kayıtları')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@ApiBadRequestResponse()
@ApiConflictResponse()
@ApiNotFoundResponse()
@CompanyScoped()
@Roles(UserRole.COMPANY_ADMIN, UserRole.EMPLOYER)
@Controller('company/production-records')
export class ProductionController {
  constructor(private readonly service: ProductionService) {}
  @Post()
  @ApiOperation({
    summary: 'Üretim kaydı ekle; aynı requestId ile tekrar gönderim güvenlidir',
  })
  @ApiCreatedResponse({ type: ProductionMutationResponseDto })
  create(
    @CurrentCompanyId() companyId: number,
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateProductionRecordDto,
  ) {
    return this.service.create(companyId, req.user.id, dto);
  }
  @Get()
  @ApiOperation({ summary: 'Şirketin üretim kayıtlarını filtrele ve listele' })
  @ApiOkResponse({ type: ProductionPageDto })
  list(
    @CurrentCompanyId() companyId: number,
    @Req() req: AuthenticatedRequest,
    @Query() query: ListProductionRecordsDto,
  ) {
    return this.service.list(companyId, req.user.role, query);
  }
  @Get(':id')
  @ApiOperation({ summary: 'Üretim kaydı detayını getir' })
  @ApiOkResponse({ type: ProductionRecordDto })
  get(
    @CurrentCompanyId() companyId: number,
    @Param('id', IdPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.get(companyId, id, req.user.role);
  }
  @Patch(':id')
  @Roles(UserRole.COMPANY_ADMIN)
  @ApiOperation({
    summary: 'Güncel version ve gerekçe ile düzelt (companyadmin)',
  })
  @ApiOkResponse({ type: ProductionMutationResponseDto })
  update(
    @CurrentCompanyId() companyId: number,
    @Param('id', IdPipe) id: number,
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateProductionRecordDto,
  ) {
    return this.service.update(companyId, req.user.id, id, dto);
  }
  @Delete(':id')
  @Roles(UserRole.COMPANY_ADMIN)
  @ApiOperation({
    summary:
      'Version ve gerekçe ile kontrollü sil; geçmiş korunur (companyadmin)',
  })
  @ApiOkResponse({ type: ProductionMutationResponseDto })
  remove(
    @CurrentCompanyId() companyId: number,
    @Param('id', IdPipe) id: number,
    @Req() req: AuthenticatedRequest,
    @Body() dto: ProductionMutationDto,
  ) {
    return this.service.remove(companyId, req.user.id, id, dto);
  }
}
