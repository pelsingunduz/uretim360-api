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
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import {
  ProductResponseDto,
  ProductsPageDto,
} from './dto/product-response.dto';
import { ProductsService } from './products.service';

@ApiTags('Ürünler')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@ApiBadRequestResponse()
@CompanyScoped()
@Roles(UserRole.COMPANY_ADMIN, UserRole.EMPLOYER)
@Controller('company/products')
export class ProductsController {
  constructor(private readonly service: ProductsService) {}
  @Post()
  @Roles(UserRole.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Ürünler: yeni tanım oluştur (companyadmin)' })
  @ApiCreatedResponse({ type: ProductResponseDto })
  @ApiConflictResponse()
  @ApiNotFoundResponse()
  create(@CurrentCompanyId() companyId: number, @Body() dto: CreateProductDto) {
    return this.service.create(companyId, dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Ürünler: listele; employer yalnızca aktif kayıtları görür',
  })
  @ApiOkResponse({ type: ProductsPageDto })
  list(
    @CurrentCompanyId() companyId: number,
    @Req() request: AuthenticatedRequest,
    @Query() query: ListQueryDto,
  ) {
    return this.service.list(companyId, request.user.role, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Ürünler: kendi şirketindeki tanımı getir' })
  @ApiOkResponse({ type: ProductResponseDto })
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
  @ApiOperation({ summary: 'Ürünler: tanımı güncelle (companyadmin)' })
  @ApiOkResponse({ type: ProductResponseDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  update(
    @CurrentCompanyId() companyId: number,
    @Param('id', IdPipe) id: number,
    @Body() dto: UpdateProductDto,
  ) {
    return this.service.update(companyId, id, dto);
  }

  @Patch(':id/status')
  @Roles(UserRole.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Ürünler: aktif/pasif yap (companyadmin)' })
  @ApiOkResponse({ type: ProductResponseDto })
  @ApiNotFoundResponse()
  status(
    @CurrentCompanyId() companyId: number,
    @Param('id', IdPipe) id: number,
    @Body() dto: StatusDto,
  ) {
    return this.service.setStatus(companyId, id, dto.isActive);
  }
}
