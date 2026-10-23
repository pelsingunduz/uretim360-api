import {
  Body,
  Controller,
  Get,
  HttpCode,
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
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiAcceptedResponse,
} from '@nestjs/swagger';
import { IdPipe } from '../../common/pipes/id.pipe';
import {
  CompanyScoped,
  CurrentCompanyId,
} from '../auth/decorators/company-scoped.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedRequest } from '../auth/types/authenticated-request';
import { UserRole } from '../users/enums/user-role.enum';
import { DailyReportQueryDto } from '../reports/dto/daily-report-query.dto';
import {
  ListNotificationJobsDto,
  NotificationJobDto,
  NotificationJobsPageDto,
  NotificationPreferenceDto,
  UpdateNotificationPreferenceDto,
} from './dto/notification.dto';
import { NotificationsService } from './notifications.service';
@ApiTags('Bildirimler')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@ApiBadRequestResponse()
@CompanyScoped()
@Roles(UserRole.COMPANY_ADMIN, UserRole.EMPLOYER)
@Controller('company/notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}
  @Get('preferences')
  @ApiOperation({ summary: 'Kendi günlük e-posta tercihlerim' })
  @ApiOkResponse({ type: NotificationPreferenceDto })
  preferences(
    @CurrentCompanyId() companyId: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.preferences(companyId, req.user.id);
  }
  @Patch('preferences')
  @ApiOperation({
    summary: 'Kendi e-posta tercihini ve İstanbul saatini ayarla',
  })
  @ApiOkResponse({ type: NotificationPreferenceDto })
  update(
    @CurrentCompanyId() companyId: number,
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateNotificationPreferenceDto,
  ) {
    return this.service.updatePreferences(companyId, req.user.id, dto);
  }
  @Post('daily-email')
  @HttpCode(202)
  @ApiOperation({
    summary:
      'Günün raporunu kendi hesap e-postama göndermek için kuyruğa al; kullanıcı/gün başına tek iş',
  })
  @ApiAcceptedResponse({ type: NotificationJobDto })
  @ApiConflictResponse()
  enqueue(
    @CurrentCompanyId() companyId: number,
    @Req() req: AuthenticatedRequest,
    @Body() dto: DailyReportQueryDto,
  ) {
    return this.service.enqueue(companyId, req.user.id, dto.date);
  }
  @Get('jobs')
  @ApiOperation({ summary: 'Yalnızca kendi gönderim kuyruğumu listele' })
  @ApiOkResponse({ type: NotificationJobsPageDto })
  jobs(
    @CurrentCompanyId() companyId: number,
    @Req() req: AuthenticatedRequest,
    @Query() query: ListNotificationJobsDto,
  ) {
    return this.service.list(companyId, req.user.id, query);
  }
  @Post('jobs/:id/retry')
  @HttpCode(202)
  @ApiOperation({
    summary: 'Kendi başarısız veya iptal edilmiş gönderimimi yeniden dene',
  })
  @ApiAcceptedResponse({ type: NotificationJobDto })
  @ApiConflictResponse()
  @ApiNotFoundResponse()
  retry(
    @CurrentCompanyId() companyId: number,
    @Req() req: AuthenticatedRequest,
    @Param('id', IdPipe) id: number,
  ) {
    return this.service.retry(companyId, req.user.id, id);
  }
}
