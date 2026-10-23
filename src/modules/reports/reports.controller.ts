import type { Response } from 'express';
import {
  ExportReportQueryDto,
  GroupedReportQueryDto,
} from './dto/grouped-report-query.dto';
import { GroupedReportResponseDto } from './dto/grouped-report-response.dto';
import { ApiProduces } from '@nestjs/swagger';
import { Controller, Get, Query, Res } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import {
  CompanyScoped,
  CurrentCompanyId,
} from '../auth/decorators/company-scoped.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/enums/user-role.enum';
import { DailyReportQueryDto } from './dto/daily-report-query.dto';
import { DailyReportResponseDto } from './dto/daily-report-response.dto';
import { ReportsService } from './reports.service';
@ApiTags('Üretim raporları')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@ApiBadRequestResponse()
@CompanyScoped()
@Roles(UserRole.COMPANY_ADMIN, UserRole.EMPLOYER)
@Controller('company/reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}
  @Get('grouped')
  @ApiOperation({
    summary:
      'Bant, işçi, ürün veya operasyona göre rapor; en fazla 366 günlük aralık',
  })
  @ApiOkResponse({ type: GroupedReportResponseDto })
  @ApiUnprocessableEntityResponse()
  grouped(
    @CurrentCompanyId() companyId: number,
    @Query() query: GroupedReportQueryDto,
  ) {
    return this.reports.grouped(companyId, query);
  }
  @Get('export')
  @ApiOperation({
    summary:
      'Filtrelenmiş gruplu raporu Excel uyumlu CSV indir; en fazla 10000 grup',
  })
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  @ApiUnprocessableEntityResponse()
  async export(
    @CurrentCompanyId() companyId: number,
    @Query() query: ExportReportQueryDto,
    @Res() response: Response,
  ) {
    const csv = await this.reports.export(companyId, query);
    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="uretim-${query.groupBy}-${query.dateFrom}-${query.dateTo}.csv"`,
    );
    response.setHeader('Cache-Control', 'no-store');
    response.send(csv);
  }
  @Get('daily')
  @ApiOperation({
    summary: 'Seçilen günün üretim özeti',
    description:
      'Yalnızca kendi şirketinizin silinmemiş kayıtlarını sayar. Tarih zorunludur. Bitmiş adet kayıt anındaki son operasyona göre hesaplanır; kapsam eksikse completionCoverage=partial döner.',
  })
  @ApiOkResponse({ type: DailyReportResponseDto })
  @ApiUnprocessableEntityResponse({
    description: 'Toplam güvenli tam sayı sınırını aşıyor.',
  })
  daily(
    @CurrentCompanyId() companyId: number,
    @Query() query: DailyReportQueryDto,
  ) {
    return this.reports.daily(companyId, query.date);
  }
}
