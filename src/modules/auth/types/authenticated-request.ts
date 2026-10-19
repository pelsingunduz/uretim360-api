import type { Request } from 'express';
import type { CurrentUserDto } from '../dto/current-user.dto';

export type AuthenticatedRequest = Request & {
  user: CurrentUserDto;
  sessionId: number;
  companyId?: number;
};
