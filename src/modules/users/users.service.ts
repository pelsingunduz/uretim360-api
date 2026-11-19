import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { DataSource, MoreThan, Repository } from 'typeorm';
import { Logger } from '@nestjs/common';
import { hashToken } from '../../common/security/token';
import { MailService } from '../mail/mail.service';
import { ListQueryDto } from '../../common/dto/list-query.dto';
import { hashPassword } from '../../common/security/password';
import { PasswordReset } from '../auth/entities/password-reset.entity';
import { Session } from '../auth/entities/session.entity';
import { Company } from '../companies/entities/company.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { PasswordLinkResponseDto, UpdateUserDto } from './dto/update-user.dto';
import {
  CreatedUserResponseDto,
  UserResponseDto,
} from './dto/user-response.dto';
import { User } from './entities/user.entity';
import { UserRole } from './enums/user-role.enum';

export function userResponse(user: User): UserResponseDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    companyId: user.companyId,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
// Davet bağlantısı, şifre yenileme bağlantısından uzun süre geçerlidir (72 saat).
const INVITATION_TTL_MS = 72 * 60 * 60 * 1000;
// Yöneticinin gönderdiği şifre bağlantısı 24 saat geçerlidir.
const PASSWORD_LINK_TTL_MS = 24 * 60 * 60 * 1000;
@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  constructor(
    private readonly db: DataSource,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly mail: MailService,
  ) {}

  async create(
    companyId: number,
    role: UserRole.COMPANY_ADMIN | UserRole.EMPLOYER,
    dto: CreateUserDto,
  ): Promise<CreatedUserResponseDto> {
    this.requireCompany(companyId);
    // Şifre verilmezse kimsenin bilmediği rastgele bir şifre konur ve kullanıcıya
    // kendi şifresini belirleyeceği tek kullanımlık bir davet bağlantısı gönderilir.
    const invitationToken = dto.password
      ? null
      : randomBytes(32).toString('hex');
    const passwordHash = await hashPassword(
      dto.password ?? randomBytes(32).toString('hex'),
    );
    let created: { user: UserResponseDto; companyName: string };
    try {
      created = await this.db.transaction(async (manager) => {
        const company = await manager.getRepository(Company).findOne({
          where: { id: companyId, isActive: true },
          lock: { mode: 'pessimistic_read' },
        });
        if (!company) throw new NotFoundException('Aktif şirket bulunamadı.');
        const users = manager.getRepository(User);
        const user = await users.save(
          users.create({
            name: dto.name,
            email: dto.email,
            passwordHash,
            companyId,
            role,
          }),
        );
        if (invitationToken)
          await manager.getRepository(PasswordReset).save({
            userId: user.id,
            tokenHash: hashToken(invitationToken),
            expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
          });
        return { user: userResponse(user), companyName: company.name };
      });
    } catch (error) {
      this.rethrowConflict(error);
    }
    if (!invitationToken) return created.user;
    let invitationSent = true;
    try {
      await this.mail.sendInvitation(
        created.user.email,
        created.user.name,
        created.companyName,
        invitationToken,
      );
    } catch {
      invitationSent = false;
      this.logger.error(
        'Davet e-postası gönderilemedi. SMTP bağlantısını kontrol edin; kullanıcı "Şifremi unuttum" ile şifre belirleyebilir.',
      );
    }
    return Object.assign(created.user, { invitationSent });
  }

  async list(companyId: number, query: ListQueryDto) {
    this.requireCompany(companyId);
    const builder = this.users
      .createQueryBuilder('user')
      .where('user.companyId = :companyId', { companyId });
    if (query.isActive !== undefined)
      builder.andWhere('user.isActive = :active', { active: query.isActive });
    if (query.search)
      builder.andWhere(
        '(user.name ILIKE :search OR user.email ILIKE :search)',
        { search: `%${query.search}%` },
      );
    const [users, total] = await builder
      .orderBy('user.createdAt', 'DESC')
      .addOrderBy('user.id', 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();
    return {
      items: users.map(userResponse),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  async get(companyId: number, id: number) {
    this.requireCompany(companyId);
    const user = await this.users.findOneBy({ id, companyId });
    if (!user) throw new NotFoundException('Kullanıcı bulunamadı.');
    return userResponse(user);
  }

  async updateEmployer(companyId: number, id: number, dto: UpdateUserDto) {
    this.requireCompany(companyId);
    if (dto.name === undefined && dto.email === undefined)
      throw new BadRequestException('Güncellenecek alan yok.');
    try {
      return await this.db.transaction(async (manager) => {
        const company = await manager.getRepository(Company).findOne({
          where: { id: companyId, isActive: true },
          lock: { mode: 'pessimistic_read' },
        });
        if (!company) throw new NotFoundException('Aktif şirket bulunamadı.');
        const users = manager.getRepository(User);
        const user = await users.findOne({
          where: { id, companyId, role: UserRole.EMPLOYER },
          lock: { mode: 'pessimistic_write' },
        });
        if (!user) throw new NotFoundException('Çalışan hesabı bulunamadı.');
        if (dto.name !== undefined) user.name = dto.name;
        if (dto.email !== undefined && dto.email !== user.email) {
          user.email = dto.email;
          await manager.delete(Session, { userId: id });
          await manager.delete(PasswordReset, { userId: id });
        }
        return userResponse(await users.save(user));
      });
    } catch (error) {
      this.rethrowConflict(error);
    }
  }

  async setEmployerStatus(companyId: number, id: number, isActive: boolean) {
    this.requireCompany(companyId);
    return this.db.transaction(async (manager) => {
      const company = await manager.getRepository(Company).findOne({
        where: { id: companyId, isActive: true },
        lock: { mode: 'pessimistic_read' },
      });
      if (!company) throw new NotFoundException('Aktif şirket bulunamadı.');
      const users = manager.getRepository(User);
      const user = await users.findOne({
        where: { id, companyId, role: UserRole.EMPLOYER },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw new NotFoundException('Çalışan hesabı bulunamadı.');
      user.isActive = isActive;
      if (!isActive) {
        await manager.delete(Session, { userId: id });
        await manager.delete(PasswordReset, { userId: id });
      }
      return userResponse(await users.save(user));
    });
  }

  // Yönetici, unutulan şifre için kişiye 24 saat geçerli şifre belirleme bağlantısı gönderir.
  // companyId verilirse yalnızca o şirketteki, verilen roldeki hesap için çalışır.
  async sendPasswordLink(
    companyId: number,
    id: number,
    role: UserRole.COMPANY_ADMIN | UserRole.EMPLOYER,
  ): Promise<PasswordLinkResponseDto> {
    this.requireCompany(companyId);
    const token = randomBytes(32).toString('hex');
    const target = await this.db.transaction(async (manager) => {
      const company = await manager.getRepository(Company).findOne({
        where: { id: companyId, isActive: true },
        lock: { mode: 'pessimistic_read' },
      });
      if (!company) throw new NotFoundException('Aktif şirket bulunamadı.');
      const user = await manager.getRepository(User).findOne({
        where: { id, companyId, role, isActive: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw new NotFoundException('Aktif hesap bulunamadı.');
      const resets = manager.getRepository(PasswordReset);
      if (
        await resets.existsBy({
          userId: user.id,
          createdAt: MoreThan(new Date(Date.now() - 60000)),
        })
      )
        throw new ConflictException(
          'Bu kişiye az önce bağlantı gönderildi. Bir dakika sonra tekrar deneyin.',
        );
      await resets.delete({ userId: user.id });
      await resets.save({
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + PASSWORD_LINK_TTL_MS),
      });
      return { email: user.email, name: user.name, companyName: company.name };
    });
    try {
      await this.mail.sendPasswordLink(
        target.email,
        target.name,
        target.companyName,
        token,
      );
      return { sent: true, email: target.email };
    } catch {
      this.logger.error(
        'Şifre bağlantısı e-postası gönderilemedi. SMTP bağlantısını kontrol edin.',
      );
      return { sent: false, email: target.email };
    }
  }

  // Yönetici çalışana geçici şifre verir (e-postasına bakamayan çalışanlar için).
  // Çalışanın açık oturumları ve bekleyen şifre bağlantıları iptal edilir.
  async setEmployerPassword(companyId: number, id: number, password: string) {
    this.requireCompany(companyId);
    const passwordHash = await hashPassword(password);
    return this.db.transaction(async (manager) => {
      const company = await manager.getRepository(Company).findOne({
        where: { id: companyId, isActive: true },
        lock: { mode: 'pessimistic_read' },
      });
      if (!company) throw new NotFoundException('Aktif şirket bulunamadı.');
      const users = manager.getRepository(User);
      const user = await users.findOne({
        where: { id, companyId, role: UserRole.EMPLOYER },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw new NotFoundException('Çalışan hesabı bulunamadı.');
      user.passwordHash = passwordHash;
      await users.save(user);
      await manager.delete(Session, { userId: id });
      await manager.delete(PasswordReset, { userId: id });
    });
  }

  async updateProfile(id: number, name: string) {
    return this.db.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const user = await users.findOne({
        where: { id, isActive: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw new NotFoundException('Kullanıcı bulunamadı.');
      user.name = name;
      return userResponse(await users.save(user));
    });
  }

  private requireCompany(companyId: number): void {
    if (!Number.isSafeInteger(companyId) || companyId < 1)
      throw new ForbiddenException('Şirket kapsamı gerekli.');
  }

  private rethrowConflict(error: unknown): never {
    if (
      (error as { driverError?: { code?: string } }).driverError?.code ===
      '23505'
    )
      throw new ConflictException('E-posta adresi zaten kullanılıyor.');
    throw error;
  }
}
