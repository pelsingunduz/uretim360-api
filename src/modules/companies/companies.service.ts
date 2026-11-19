import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { UserRole } from '../users/enums/user-role.enum';
import { ListQueryDto } from '../../common/dto/list-query.dto';
import { PasswordReset } from '../auth/entities/password-reset.entity';
import { Session } from '../auth/entities/session.entity';
import { User } from '../users/entities/user.entity';
import { Company } from './entities/company.entity';
import { CompanyResponseDto } from './dto/company-response.dto';
function companyResponse(company: Company): CompanyResponseDto {
  return { id: company.id, name: company.name, isActive: company.isActive };
}
@Injectable()
export class CompaniesService {
  constructor(
    private readonly db: DataSource,
    @InjectRepository(Company) private readonly companies: Repository<Company>,
  ) {}
  async create(name: string) {
    return companyResponse(
      await this.companies.save(this.companies.create({ name })),
    );
  }
  async list(query: ListQueryDto) {
    const builder = this.companies.createQueryBuilder('company');
    if (query.isActive !== undefined)
      builder.andWhere('company.isActive = :active', {
        active: query.isActive,
      });
    if (query.search)
      builder.andWhere('company.name ILIKE :search', {
        search: `%${query.search}%`,
      });
    const [companies, total] = await builder
      .orderBy('company.createdAt', 'DESC')
      .addOrderBy('company.id', 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();
    // Sistem yöneticisi listede her şirketin yöneticilerini de görebilsin.
    const admins = companies.length
      ? await this.db.getRepository(User).find({
          where: {
            companyId: In(companies.map((c) => c.id)),
            role: UserRole.COMPANY_ADMIN,
          },
          select: {
            id: true,
            name: true,
            email: true,
            isActive: true,
            companyId: true,
          },
          order: { name: 'ASC' },
        })
      : [];
    return {
      items: companies.map((company) =>
        Object.assign(companyResponse(company), {
          admins: admins
            .filter((a) => a.companyId === company.id)
            .map(({ id, name, email, isActive }) => ({
              id,
              name,
              email,
              isActive,
            })),
        }),
      ),
      total,
      page: query.page,
      limit: query.limit,
    };
  }
  async get(id: number) {
    const company = await this.companies.findOneBy({ id });
    if (!company) throw new NotFoundException('Şirket bulunamadı.');
    return companyResponse(company);
  }
  async getOwnCompany(companyId: number) {
    if (!Number.isSafeInteger(companyId) || companyId < 1)
      throw new ForbiddenException('Şirket kapsamı gerekli.');
    const company = await this.companies.findOneBy({
      id: companyId,
      isActive: true,
    });
    if (!company) throw new NotFoundException('Şirket bulunamadı.');
    return companyResponse(company);
  }
  async update(id: number, name: string) {
    return this.db.transaction(async (manager) => {
      const companies = manager.getRepository(Company);
      const company = await companies.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!company) throw new NotFoundException('Şirket bulunamadı.');
      company.name = name;
      return companyResponse(await companies.save(company));
    });
  }
  async setStatus(id: number, isActive: boolean) {
    return this.db.transaction(async (manager) => {
      const companies = manager.getRepository(Company);
      const company = await companies.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!company) throw new NotFoundException('Şirket bulunamadı.');
      company.isActive = isActive;
      if (!isActive) {
        const users = await manager
          .getRepository(User)
          .find({ where: { companyId: id }, select: { id: true } });
        for (const user of users) {
          await manager.delete(Session, { userId: user.id });
          await manager.delete(PasswordReset, { userId: user.id });
        }
      }
      return companyResponse(await companies.save(company));
    });
  }
}
