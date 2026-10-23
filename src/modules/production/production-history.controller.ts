import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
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
import { ListProductionAuditDto } from './dto/list-production-audit.dto';
import { ProductionMutationDto } from './dto/production-mutation.dto';
import {
  ProductionAuditDto,
  ProductionAuditPageDto,
  ProductionMutationResponseDto,
} from './dto/production-response.dto';
import { ProductionHistoryService } from './production-history.service';
import { ProductionService } from './production.service';
@ApiTags('Üretim işlem geçmişi')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@ApiBadRequestResponse()
@ApiNotFoundResponse()
@CompanyScoped()
@Roles(UserRole.COMPANY_ADMIN)
@Controller('company/production-history')
export class ProductionHistoryController {
  constructor(
    private readonly history: ProductionHistoryService,
    private readonly production: ProductionService,
  ) {}
  @Get()
  @ApiOperation({
    summary: 'Şirketin üretim işlem geçmişini listele (companyadmin)',
  })
  @ApiOkResponse({ type: ProductionAuditPageDto })
  list(
    @CurrentCompanyId() companyId: number,
    @Query() query: ListProductionAuditDto,
  ) {
    return this.history.list(companyId, query);
  }
  @Get(':id')
  @ApiOperation({
    summary: 'İşlemin önceki ve sonraki durumunu getir (companyadmin)',
  })
  @ApiOkResponse({ type: ProductionAuditDto })
  get(@CurrentCompanyId() companyId: number, @Param('id', IdPipe) id: number) {
    return this.history.get(companyId, id);
  }
  @Post(':id/undo')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Son değişikliği 15 dakika içinde geri al; version ve gerekçe gerekir',
  })
  @ApiOkResponse({ type: ProductionMutationResponseDto })
  @ApiConflictResponse()
  undo(
    @CurrentCompanyId() companyId: number,
    @Param('id', IdPipe) id: number,
    @Req() req: AuthenticatedRequest,
    @Body() dto: ProductionMutationDto,
  ) {
    return this.production.undo(companyId, req.user.id, id, dto);
  }
}
