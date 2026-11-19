import { Injectable, UnauthorizedException } from '@nestjs/common';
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

@Injectable()
export class AuthService {
  // Kullanıcı bulunmasa da hash kontrolü yaparak yanıt süresi farkını azaltır.
  private readonly dummyHash = hashPassword(randomBytes(32).toString('hex'));

  constructor(
    private readonly db: DataSource,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Session)
    private readonly sessions: Repository<Session>,
  ) {}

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

    if (
      !user ||
      !passwordMatches ||
      !user.isActive ||
      (user.role !== UserRole.SYSTEM_ADMIN && !user.company?.isActive)
    ) {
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
