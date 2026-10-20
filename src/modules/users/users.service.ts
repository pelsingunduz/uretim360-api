import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ListQueryDto } from '../../common/dto/list-query.dto';
import { hashPassword } from '../../common/security/password';
import { PasswordReset } from '../auth/entities/password-reset.entity';
import { Session } from '../auth/entities/session.entity';
import { Company } from '../companies/entities/company.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserResponseDto } from './dto/user-response.dto';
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
@Injectable()
export class UsersService {
  constructor(
    private readonly db: DataSource,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async create(
    companyId: number,
    role: UserRole.COMPANY_ADMIN | UserRole.EMPLOYER,
    dto: CreateUserDto,
  ) {
    this.requireCompany(companyId);
    const passwordHash = await hashPassword(dto.password);
    try {
      return await this.db.transaction(async (manager) => {
        const company = await manager
          .getRepository(Company)
          .findOne({
            where: { id: companyId, isActive: true },
            lock: { mode: 'pessimistic_read' },
          });
        if (!company) throw new NotFoundException('Aktif şirket bulunamadı.');
        const users = manager.getRepository(User);
        return userResponse(
          await users.save(
            users.create({
              name: dto.name,
              email: dto.email,
              passwordHash,
              companyId,
              role,
            }),
          ),
        );
      });
    } catch (error) {
      this.rethrowConflict(error);
    }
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
        const company = await manager
          .getRepository(Company)
          .findOne({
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
      const company = await manager
        .getRepository(Company)
        .findOne({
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
