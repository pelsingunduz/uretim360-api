import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { CurrentUserDto } from '../auth/dto/current-user.dto';
import { Company } from './entities/company.entity';
import { CompanyResponseDto } from './dto/company-response.dto';

@Injectable()
export class CompaniesService {
  constructor(
    @InjectRepository(Company) private readonly companies: Repository<Company>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  private requireCompany(companyId: number): void {
    if (!Number.isSafeInteger(companyId) || companyId < 1) {
      throw new ForbiddenException('Şirket kapsamı gerekli.');
    }
  }

  async getOwnCompany(companyId: number): Promise<CompanyResponseDto> {
    this.requireCompany(companyId);
    const company = await this.companies.findOneBy({
      id: companyId,
      isActive: true,
    });
    if (!company) throw new NotFoundException('Şirket bulunamadı.');
    return { id: company.id, name: company.name, isActive: company.isActive };
  }

  async getUser(companyId: number, userId: number): Promise<CurrentUserDto> {
    this.requireCompany(companyId);
    // Sadece id ile aramak başka şirketlerin kullanıcılarını açığa çıkarır.
    const user = await this.users.findOneBy({ id: userId, companyId });
    if (!user) throw new NotFoundException('Kullanıcı bulunamadı.');
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
    };
  }
}
