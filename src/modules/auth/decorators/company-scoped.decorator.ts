import {
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  SetMetadata,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../types/authenticated-request';

export const COMPANY_SCOPED_KEY = 'auth:companyScoped';
export const CompanyScoped = () => SetMetadata(COMPANY_SCOPED_KEY, true);

export const CurrentCompanyId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): number => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.companyId)
      throw new ForbiddenException('Şirket kapsamı gerekli.');
    return request.companyId;
  },
);
