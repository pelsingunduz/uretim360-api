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
import { CreateWorkerDto } from './dto/create-worker.dto';
import { UpdateWorkerDto } from './dto/update-worker.dto';
import { WorkerResponseDto, WorkersPageDto } from './dto/worker-response.dto';
import { WorkersService } from './workers.service';

@ApiTags('İşçiler')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@ApiBadRequestResponse()
@CompanyScoped()
@Roles(UserRole.COMPANY_ADMIN, UserRole.EMPLOYER)
// Bu sınıf /company/workers adresine gelen istekleri karşılar.
// Api... etiketleri belge içindir; gerçek yetkiyi AuthGuard, Roles ve CompanyScoped denetler.
@Controller('company/workers')
export class WorkersController {
  // Nest bu sınıfa hazır bir WorkersService verir; burada new ile kendimiz oluşturmuyoruz.
  constructor(private readonly service: WorkersService) {}
  @Post()
  @Roles(UserRole.COMPANY_ADMIN)
  @ApiOperation({ summary: 'İşçiler: yeni tanım oluştur (companyadmin)' })
  @ApiCreatedResponse({ type: WorkerResponseDto })
  @ApiConflictResponse()
  @ApiNotFoundResponse()
  // @Body formdan gönderilen bilgiyi alır. Şirket kimliği ise güvenilir oturumdan gelir.
  // Controller isteği karşılar; kayıt işini service yapar.
  create(@CurrentCompanyId() companyId: number, @Body() dto: CreateWorkerDto) {
    return this.service.create(companyId, dto);
  }

  @Get()
  @ApiOperation({
    summary: 'İşçiler: listele; employer yalnızca aktif kayıtları görür',
  })
  @ApiOkResponse({ type: WorkersPageDto })
  list(
    @CurrentCompanyId() companyId: number,
    @Req() request: AuthenticatedRequest,
    @Query() query: ListQueryDto,
  ) {
    return this.service.list(companyId, request.user.role, query);
  }

  // :id değişken bir adres parçasıdır: /company/workers/7 için id = 7 olur.
  // IdPipe, gelen değerin uygun bir kimlik numarası olduğunu kontrol eder.
  @Get(':id')
  @ApiOperation({ summary: 'İşçiler: kendi şirketindeki tanımı getir' })
  @ApiOkResponse({ type: WorkerResponseDto })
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
  @ApiOperation({ summary: 'İşçiler: tanımı güncelle (companyadmin)' })
  @ApiOkResponse({ type: WorkerResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  update(
    @CurrentCompanyId() companyId: number,
    @Param('id', IdPipe) id: number,
    @Body() dto: UpdateWorkerDto,
  ) {
    return this.service.update(companyId, id, dto);
  }

  @Patch(':id/status')
  @Roles(UserRole.COMPANY_ADMIN)
  @ApiOperation({ summary: 'İşçiler: aktif/pasif yap (companyadmin)' })
  @ApiOkResponse({ type: WorkerResponseDto })
  @ApiNotFoundResponse()
  status(
    @CurrentCompanyId() companyId: number,
    @Param('id', IdPipe) id: number,
    @Body() dto: StatusDto,
  ) {
    return this.service.setStatus(companyId, id, dto.isActive);
  }
}
