import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { DataSource, MoreThan } from 'typeorm';
import {
  hashPassword,
  verifyPassword,
} from '../../../common/security/password';
import { hashToken } from '../../../common/security/token';
import { Company } from '../../companies/entities/company.entity';
import { MailService } from '../../mail/mail.service';
import { User } from '../../users/entities/user.entity';
import { UserRole } from '../../users/enums/user-role.enum';
import { ChangePasswordDto, ResetPasswordDto } from '../dto/password.dto';
import { PasswordReset } from '../entities/password-reset.entity';
import { Session } from '../entities/session.entity';

@Injectable()
export class AccountSecurityService {
  private readonly logger = new Logger(AccountSecurityService.name);
  constructor(
    private readonly db: DataSource,
    private readonly mail: MailService,
  ) {}

  async changePassword(id: number, dto: ChangePasswordDto): Promise<void> {
    const passwordHash = await hashPassword(dto.newPassword);
    await this.db.transaction(async (manager) => {
      const user = await manager
        .getRepository(User)
        .createQueryBuilder('user')
        .addSelect('user.passwordHash')
        .where('user.id = :id', { id })
        .setLock('pessimistic_write')
        .getOne();
      if (
        !user?.isActive ||
        !(await verifyPassword(dto.currentPassword, user.passwordHash))
      )
        throw new UnauthorizedException('Mevcut şifre hatalı.');
      if (await verifyPassword(dto.newPassword, user.passwordHash))
        throw new BadRequestException(
          'Yeni şifre mevcut şifreden farklı olmalı.',
        );
      user.passwordHash = passwordHash;
      await manager.save(user);
      await manager.delete(Session, { userId: id });
      await manager.delete(PasswordReset, { userId: id });
    });
  }

  async forgotPassword(email: string): Promise<{ message: string }> {
    const message = 'Hesap uygunsa şifre yenileme e-postası gönderilecektir.';
    const token = randomBytes(32).toString('hex');
    const recipient = await this.db.transaction(async (manager) => {
      const user = await manager
        .getRepository(User)
        .findOne({
          where: { email, isActive: true },
          lock: { mode: 'pessimistic_write' },
        });
      if (!user) return null;
      if (
        user.role !== UserRole.SYSTEM_ADMIN &&
        (!user.companyId ||
          !(await manager
            .getRepository(Company)
            .existsBy({ id: user.companyId, isActive: true })))
      )
        return null;
      const resets = manager.getRepository(PasswordReset);
      // Aynı hesap için arka arkaya e-posta gönderilmesini sınırla.
      if (
        await resets.existsBy({
          userId: user.id,
          createdAt: MoreThan(new Date(Date.now() - 60000)),
        })
      )
        return null;
      await resets.delete({ userId: user.id });
      await resets.save(
        resets.create({
          userId: user.id,
          tokenHash: hashToken(token),
          expiresAt: new Date(Date.now() + 15 * 60000),
        }),
      );
      return user.email;
    });
    if (recipient) {
      try {
        await this.mail.sendPasswordReset(recipient, token);
      } catch {
        // Yanıtta hesap varlığını veya SMTP ayrıntılarını açıklama.
        this.logger.error(
          'Şifre kurtarma e-postası gönderilemedi. SMTP bağlantısını kontrol edin.',
        );
      }
    }
    return { message };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    const tokenHash = hashToken(dto.token);
    const initial = await this.db
      .getRepository(PasswordReset)
      .findOneBy({ tokenHash });
    if (!initial)
      throw new BadRequestException(
        'Şifre yenileme kodu geçersiz veya süresi dolmuş.',
      );
    const passwordHash = await hashPassword(dto.newPassword);
    await this.db.transaction(async (manager) => {
      // Parola değiştirme, tekrar kullanım ve eşzamanlı reset için kullanıcıyı kilitle.
      const users = manager.getRepository(User);
      const user = await users.findOne({
        where: { id: initial.userId },
        lock: { mode: 'pessimistic_write' },
      });
      const reset = await manager
        .getRepository(PasswordReset)
        .findOneBy({ id: initial.id, tokenHash });
      if (
        !user?.isActive ||
        !reset ||
        reset.usedAt ||
        reset.expiresAt.getTime() <= Date.now()
      )
        throw new BadRequestException(
          'Şifre yenileme kodu geçersiz veya süresi dolmuş.',
        );
      if (
        user.role !== UserRole.SYSTEM_ADMIN &&
        (!user.companyId ||
          !(await manager
            .getRepository(Company)
            .existsBy({ id: user.companyId, isActive: true })))
      )
        throw new BadRequestException(
          'Şifre yenileme kodu geçersiz veya süresi dolmuş.',
        );
      user.passwordHash = passwordHash;
      await users.save(user);
      await manager.delete(Session, { userId: user.id });
      await manager
        .getRepository(PasswordReset)
        .createQueryBuilder()
        .update()
        .set({ usedAt: new Date() })
        .where('user_id = :userId', { userId: user.id })
        .execute();
    });
  }
}
