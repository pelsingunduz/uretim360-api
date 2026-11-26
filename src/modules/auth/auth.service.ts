import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { Company } from '../companies/entities/company.entity';
import { hashPassword, verifyPassword } from '../../common/security/password';
import { User } from '../users/entities/user.entity';
import { UserRole } from '../users/enums/user-role.enum';
import { LoginDto } from './dto/login.dto';
import { LoginResponseDto } from './dto/login-response.dto';
import { Session } from './entities/session.entity';
import { hashToken } from '../../common/security/token';
import { sessionPolicy } from './session-policy';
import { RegisterDto } from './dto/register.dto';
import { MailService } from '../mail/mail.service';
import {
  ApprovalStatus,
  SubscriptionPlan,
} from '../companies/enums/subscription.enum';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  // Kullanıcı bulunmasa da hash kontrolü yaparak yanıt süresi farkını azaltır.
  private readonly dummyHash = hashPassword(randomBytes(32).toString('hex'));

  constructor(
    private readonly db: DataSource,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Session)
    private readonly sessions: Repository<Session>,
    private readonly mail: MailService,
  ) {}

  // Herkese açık kayıt: onay bekleyen şirket + yöneticisi. Şirket kapalı başlar;
  // sistem yöneticisi onaylayınca açılır ve deneme süresi başlar.
  async register(dto: RegisterDto) {
    const passwordHash = await hashPassword(dto.password);
    let company: Company;
    try {
      company = await this.db.transaction(async (manager) => {
        const created = await manager.getRepository(Company).save(
          manager.getRepository(Company).create({
            name: dto.companyName,
            phone: dto.phone || null,
            isActive: false,
            approvalStatus: ApprovalStatus.PENDING,
            plan: SubscriptionPlan.TRIAL,
            subscriptionEndsAt: null,
          }),
        );
        await manager.getRepository(User).save(
          manager.getRepository(User).create({
            name: dto.name,
            email: dto.email,
            passwordHash,
            companyId: created.id,
            role: UserRole.COMPANY_ADMIN,
          }),
        );
        return created;
      });
    } catch (error) {
      if ((error as { code?: string }).code === '23505')
        throw new ConflictException(
          'Bu e-posta adresiyle zaten bir hesap var. Giriş yapın ya da "Şifremi unuttum" ile şifrenizi yenileyin.',
        );
      throw error;
    }
    await this.mailSafely(() =>
      this.mail.sendSignupReceived(dto.email, dto.name, company.name),
    );
    const systemAdmins = await this.users.find({
      where: { role: UserRole.SYSTEM_ADMIN, isActive: true },
      select: { email: true },
    });
    for (const admin of systemAdmins)
      await this.mailSafely(() =>
        this.mail.sendSignupNotice(admin.email, company, {
          name: dto.name,
          email: dto.email,
        }),
      );
    return {
      message:
        'Başvurunuz alındı. İncelendikten sonra size e-postayla haber vereceğiz.',
    };
  }

  private async mailSafely(send: () => Promise<void>) {
    try {
      await send();
    } catch {
      this.logger.error(
        'Kayıt bildirim e-postası gönderilemedi. SMTP ayarlarını kontrol edin.',
      );
    }
  }

  async login(dto: LoginDto): Promise<LoginResponseDto> {
    const user = await this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .leftJoinAndSelect('user.company', 'company')
      .where('user.email = :email', { email: dto.email })
      .getOne();

    const passwordMatches = await verifyPassword(
      dto.password,
      user?.passwordHash ?? (await this.dummyHash),
    );

    if (!user || !passwordMatches || !user.isActive)
      throw new UnauthorizedException('E-posta veya şifre hatalı.');
    // Şifre doğruysa başvuru durumunu açıkça söyle (hesap varlığını şifresiz sızdırmaz).
    if (user.role !== UserRole.SYSTEM_ADMIN && !user.company?.isActive) {
      if (user.company?.approvalStatus === ApprovalStatus.PENDING)
        throw new ForbiddenException(
          'Başvurunuz inceleniyor. Onaylandığında size e-postayla haber vereceğiz.',
        );
      if (user.company?.approvalStatus === ApprovalStatus.REJECTED)
        throw new ForbiddenException(
          'Başvurunuz onaylanmadı. Ayrıntılar için size gönderilen e-postaya bakın.',
        );
      throw new UnauthorizedException('E-posta veya şifre hatalı.');
    }

    // Oturum kullanıldıkça uzar (bkz. session-policy). İlk bitiş: hareketsizlik süresi kadar sonra.
    const persistent = dto.rememberMe === true;
    const idleMs = sessionPolicy(persistent).idleMs;
    const expiresIn = idleMs / 1000;
    const expiresAt = new Date(Date.now() + idleMs);
    const accessToken = randomBytes(32).toString('hex');

    await this.db.transaction(async (manager) => {
      // Şifre/aktiflik bu sırada değişmişse eski bilgilerle oturum açma.
      const current = await manager
        .getRepository(User)
        .createQueryBuilder('user')
        .addSelect('user.passwordHash')
        .where('user.id = :id', { id: user.id })
        .setLock('pessimistic_write')
        .getOne();
      if (
        !current?.isActive ||
        current.passwordHash !== user.passwordHash ||
        (current.role !== UserRole.SYSTEM_ADMIN &&
          (!current.companyId ||
            !(await manager
              .getRepository(Company)
              .existsBy({ id: current.companyId, isActive: true }))))
      ) {
        throw new UnauthorizedException('E-posta veya şifre hatalı.');
      }
      await manager.getRepository(Session).save({
        userId: current.id,
        // Ham token kullanıcıya gönderilir; veritabanında yalnızca tek yönlü özeti saklanır.
        tokenHash: hashToken(accessToken),
        expiresAt,
        persistent,
      });
    });

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn,
      expiresAt: expiresAt.toISOString(),
    };
  }

  async logout(sessionId: number, userId: number): Promise<void> {
    await this.sessions.delete({ id: sessionId, userId });
  }
}
