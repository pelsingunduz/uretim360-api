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
import { CreateTimeSlotDto } from './dto/create-time-slot.dto';
import { UpdateTimeSlotDto } from './dto/update-time-slot.dto';
import {
  TimeSlotResponseDto,
  TimeSlotsPageDto,
} from './dto/time-slot-response.dto';
import { TimeSlotsService } from './time-slots.service';

@ApiTags('Saat aralıkları')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@ApiBadRequestResponse()
@CompanyScoped()
@Roles(UserRole.COMPANY_ADMIN, UserRole.EMPLOYER)
@Controller('company/time-slots')
export class TimeSlotsController {
  constructor(private readonly service: TimeSlotsService) {}
  @Post()
  @Roles(UserRole.COMPANY_ADMIN)
  @ApiOperation({
    summary: 'Saat aralıkları: yeni tanım oluştur (companyadmin)',
  })
  @ApiCreatedResponse({ type: TimeSlotResponseDto })
  @ApiConflictResponse()
  @ApiNotFoundResponse()
  create(
    @CurrentCompanyId() companyId: number,
    @Body() dto: CreateTimeSlotDto,
  ) {
    return this.service.create(companyId, dto);
  }

  @Get()
  @ApiOperation({
    summary:
      'Saat aralıkları: listele; employer yalnızca aktif kayıtları görür',
  })
  @ApiOkResponse({ type: TimeSlotsPageDto })
  list(
    @CurrentCompanyId() companyId: number,
    @Req() request: AuthenticatedRequest,
    @Query() query: ListQueryDto,
  ) {
    return this.service.list(companyId, request.user.role, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Saat aralıkları: kendi şirketindeki tanımı getir' })
  @ApiOkResponse({ type: TimeSlotResponseDto })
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
  @ApiOperation({ summary: 'Saat aralıkları: tanımı güncelle (companyadmin)' })
  @ApiOkResponse({ type: TimeSlotResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  update(
    @CurrentCompanyId() companyId: number,
    @Param('id', IdPipe) id: number,
    @Body() dto: UpdateTimeSlotDto,
  ) {
    return this.service.update(companyId, id, dto);
  }

  @Patch(':id/status')
  @Roles(UserRole.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Saat aralıkları: aktif/pasif yap (companyadmin)' })
  @ApiOkResponse({ type: TimeSlotResponseDto })
  @ApiNotFoundResponse()
  status(
    @CurrentCompanyId() companyId: number,
    @Param('id', IdPipe) id: number,
    @Body() dto: StatusDto,
  ) {
    return this.service.setStatus(companyId, id, dto.isActive);
  }
}
