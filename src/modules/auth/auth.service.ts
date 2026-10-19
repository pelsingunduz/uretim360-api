import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { Repository } from 'typeorm';
import { hashPassword, verifyPassword } from '../../common/security/password';
import { User } from '../users/entities/user.entity';
import { UserRole } from '../users/enums/user-role.enum';
import { LoginDto } from './dto/login.dto';
import { LoginResponseDto } from './dto/login-response.dto';
import { Session } from './entities/session.entity';
import { hashToken } from '../../common/security/token';

@Injectable()
export class AuthService {
  // Kullanıcı bulunmasa da hash kontrolü yaparak yanıt süresi farkını azaltır.
  private readonly dummyHash = hashPassword(randomBytes(32).toString('hex'));

  constructor(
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

    const expiresIn = 8 * 60 * 60;
    const expiresAt = new Date(Date.now() + expiresIn * 1000);
    const accessToken = randomBytes(32).toString('hex');

    await this.sessions.save(
      this.sessions.create({
        userId: user.id,
        tokenHash: hashToken(accessToken),
        expiresAt,
      }),
    );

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
