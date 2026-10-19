import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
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
import { CurrentUserDto } from '../auth/dto/current-user.dto';
import { UserRole } from '../users/enums/user-role.enum';
import { CompaniesService } from './companies.service';
import { CompanyResponseDto } from './dto/company-response.dto';

@ApiTags('Company')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'Oturum geçersiz veya hesap/şirket pasif.',
})
@ApiForbiddenResponse({
  description: 'Rol veya şirket kapsamı bu işlem için uygun değil.',
})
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

  @Get('users/:userId')
  @Roles(UserRole.COMPANY_ADMIN)
  @ApiOperation({
    summary: 'Companyadmin: kendi şirketindeki bir kullanıcıyı getir',
  })
  @ApiOkResponse({ type: CurrentUserDto })
  @ApiNotFoundResponse({
    description: 'Kullanıcı bulunamadı veya bu şirkete ait değil.',
  })
  user(
    @CurrentCompanyId() companyId: number,
    @Param('userId', ParseIntPipe) userId: number,
  ) {
    return this.companies.getUser(companyId, userId);
  }
}
