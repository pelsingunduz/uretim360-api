import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { hashToken } from '../../../common/security/token';
import { UserRole } from '../../users/enums/user-role.enum';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { COMPANY_SCOPED_KEY } from '../decorators/company-scoped.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { Session } from '../entities/session.entity';
import { subscriptionExpired } from '../../companies/enums/subscription.enum';
import { extendedExpiry } from '../session-policy';
import type { AuthenticatedRequest } from '../types/authenticated-request';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectRepository(Session)
    private readonly sessions: Repository<Session>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    // Giriş gibi herkese açık yollarda mevcut oturum aramayız.
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    // Authorization başlığından oturum anahtarını oku. Bu projede token JWT değildir;
    // rastgele üretilmiş 64 onaltılık karakterdir, özetiyle veritabanında aranır.
    const match = /^Bearer ([a-f0-9]{64})$/i.exec(
      request.headers.authorization ?? '',
    );
    if (!match)
      throw new UnauthorizedException('Geçerli bir oturum token’ı gerekli.');

    const session = await this.sessions
      .createQueryBuilder('session')
      .innerJoinAndSelect('session.user', 'user')
      .leftJoinAndSelect('user.company', 'company')
      .where('session.tokenHash = :hash', { hash: hashToken(match[1]) })
      .andWhere('session.expiresAt > CURRENT_TIMESTAMP')
      .getOne();

    // Her istekte güncel aktiflik kontrol edilir: hesap/şirket kapatılmışsa eski token da çalışmaz.
    const user = session?.user;
    if (
      !session ||
      !user?.isActive ||
      (user.role !== UserRole.SYSTEM_ADMIN && !user.company?.isActive)
    ) {
      throw new UnauthorizedException('Oturum geçersiz veya süresi dolmuş.');
    }

    // Doğrulanan kullanıcıyı isteğe ekle; controller bunu @Req ile okuyabilir.
    request.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
    };
    request.sessionId = session.id;
    // Kayan oturum: kullanıcı aktifken süre dolmasın (iş ortasında atılmasın).
    const next = extendedExpiry(session);
    if (next)
      await this.sessions.update({ id: session.id }, { expiresAt: next });

    const targets = [context.getHandler(), context.getClass()];
    const roles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      targets,
    );
    if (roles && !roles.includes(user.role)) {
      throw new ForbiddenException('Bu işlem için yetkiniz yok.');
    }
    if (
      this.reflector.getAllAndOverride<boolean>(COMPANY_SCOPED_KEY, targets)
    ) {
      if (!user.companyId || user.role === UserRole.SYSTEM_ADMIN) {
        throw new ForbiddenException('Bu işlem şirket hesabı gerektirir.');
      }
      // Aboneliği biten şirket kayıtlarını görebilir ama değiştiremez (salt-okunur).
      if (
        !['GET', 'HEAD', 'OPTIONS'].includes(request.method) &&
        subscriptionExpired(user.company?.subscriptionEndsAt)
      ) {
        throw new HttpException(
          'Aboneliğinizin süresi doldu. Kayıtlarınızı görüntüleyebilirsiniz ama yeni kayıt giremez ve değişiklik yapamazsınız. Yenilemek için bizimle iletişime geçin.',
          HttpStatus.PAYMENT_REQUIRED,
        );
      }
      request.companyId = user.companyId;
    }
    return true;
  }
}
