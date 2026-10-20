import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  CompanyScoped,
  CurrentCompanyId,
} from '../auth/decorators/company-scoped.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/enums/user-role.enum';
import { CompaniesService } from './companies.service';
import { CompanyResponseDto } from './dto/company-response.dto';
@ApiTags('Company')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@CompanyScoped()
@Controller('company')
export class CompaniesController {
  constructor(private readonly companies: CompaniesService) {}
  @Get('me')
  @Roles(UserRole.COMPANY_ADMIN, UserRole.EMPLOYER)
  @ApiOperation({ summary: 'Oturumdaki kullanıcının şirketini getir' })
  @ApiOkResponse({ type: CompanyResponseDto })
  @ApiNotFoundResponse()
  me(@CurrentCompanyId() companyId: number) {
    return this.companies.getOwnCompany(companyId);
  }
}
