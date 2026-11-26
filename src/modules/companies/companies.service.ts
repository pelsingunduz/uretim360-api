import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { UserRole } from '../users/enums/user-role.enum';
import { MailService } from '../mail/mail.service';
import { PasswordReset } from '../auth/entities/password-reset.entity';
import { Session } from '../auth/entities/session.entity';
import { User } from '../users/entities/user.entity';
import { Company } from './entities/company.entity';
import { CompanyResponseDto } from './dto/company-response.dto';
import {
  CompaniesListQueryDto,
  CompanySubscriptionDto,
} from './dto/company-subscription.dto';
import {
  ApprovalStatus,
  endOfIstanbulDay,
  SubscriptionPlan,
  TRIAL_DAYS,
} from './enums/subscription.enum';
export function companyResponse(company: Company): CompanyResponseDto {
  return {
    id: company.id,
    name: company.name,
    isActive: company.isActive,
    approvalStatus: company.approvalStatus,
    plan: company.plan,
    subscriptionEndsAt: company.subscriptionEndsAt?.toISOString() ?? null,
    phone: company.phone,
    createdAt: company.createdAt.toISOString(),
  };
}
@Injectable()
export class CompaniesService {
  private readonly logger = new Logger(CompaniesService.name);
  constructor(
    private readonly db: DataSource,
    @InjectRepository(Company) private readonly companies: Repository<Company>,
    private readonly mail: MailService,
  ) {}
  async create(name: string) {
    return companyResponse(
      await this.companies.save(this.companies.create({ name })),
    );
  }
  async list(query: CompaniesListQueryDto) {
    const builder = this.companies.createQueryBuilder('company');
    if (query.approvalStatus)
      builder.andWhere('company.approvalStatus = :approval', {
        approval: query.approvalStatus,
      });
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
      // Onay bekleyen ya da reddedilen başvuru "Aktifleştir" ile açılamaz; önce onaylanmalı.
      if (isActive && company.approvalStatus !== ApprovalStatus.APPROVED)
        throw new ConflictException(
          'Bu şirket başvurusu henüz onaylanmadı. Önce başvuruyu onaylayın.',
        );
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

  // Kendi kendine kayıt olan şirketi onaylar: şirket açılır, deneme süresi başlar,
  // şirket yöneticisine e-posta gider.
  async approve(id: number, trialDays = TRIAL_DAYS) {
    const result = await this.db.transaction(async (manager) => {
      const companies = manager.getRepository(Company);
      const company = await companies.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!company) throw new NotFoundException('Şirket bulunamadı.');
      if (company.approvalStatus !== ApprovalStatus.PENDING)
        throw new ConflictException('Bu başvuru zaten sonuçlandırılmış.');
      const now = new Date();
      company.approvalStatus = ApprovalStatus.APPROVED;
      company.isActive = true;
      company.approvedAt = now;
      company.plan = SubscriptionPlan.TRIAL;
      company.subscriptionEndsAt = new Date(
        now.getTime() + trialDays * 24 * 60 * 60 * 1000,
      );
      const saved = await companies.save(company);
      const admins = await manager.getRepository(User).find({
        where: { companyId: id, role: UserRole.COMPANY_ADMIN, isActive: true },
      });
      return { saved, admins };
    });
    for (const admin of result.admins)
      await this.mailSafely(() =>
        this.mail.sendSignupApproved(
          admin.email,
          admin.name,
          result.saved.name,
          result.saved.subscriptionEndsAt!,
        ),
      );
    return companyResponse(result.saved);
  }

  async reject(id: number, reason?: string) {
    const result = await this.db.transaction(async (manager) => {
      const companies = manager.getRepository(Company);
      const company = await companies.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!company) throw new NotFoundException('Şirket bulunamadı.');
      if (company.approvalStatus !== ApprovalStatus.PENDING)
        throw new ConflictException('Bu başvuru zaten sonuçlandırılmış.');
      company.approvalStatus = ApprovalStatus.REJECTED;
      company.isActive = false;
      const saved = await companies.save(company);
      const admins = await manager.getRepository(User).find({
        where: { companyId: id, role: UserRole.COMPANY_ADMIN },
      });
      return { saved, admins };
    });
    for (const admin of result.admins)
      await this.mailSafely(() =>
        this.mail.sendSignupRejected(
          admin.email,
          admin.name,
          result.saved.name,
          reason || undefined,
        ),
      );
    return companyResponse(result.saved);
  }

  // Ödeme elle takip edilir: sistem yöneticisi planı ve son günü girer.
  async setSubscription(id: number, dto: CompanySubscriptionDto) {
    return this.db.transaction(async (manager) => {
      const companies = manager.getRepository(Company);
      const company = await companies.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!company) throw new NotFoundException('Şirket bulunamadı.');
      company.plan = dto.plan;
      company.subscriptionEndsAt =
        dto.plan === SubscriptionPlan.UNLIMITED || !dto.endsOn
          ? null
          : endOfIstanbulDay(dto.endsOn);
      return companyResponse(await companies.save(company));
    });
  }

  // E-posta gönderilemezse işlem geri alınmaz; hata kaydedilir.
  private async mailSafely(send: () => Promise<void>) {
    try {
      await send();
    } catch {
      this.logger.error(
        'Şirket bildirim e-postası gönderilemedi. SMTP ayarlarını kontrol edin.',
      );
    }
  }
}
