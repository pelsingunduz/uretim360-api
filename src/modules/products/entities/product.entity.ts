import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Company } from '../../companies/entities/company.entity';

@Entity('products')
@Check('CHK_products_name', 'length(btrim(name)) > 0')
@Index('UQ_products_company_code', ['companyId', 'code'], { unique: true })
@Check('CHK_products_code', 'code IS NULL OR length(btrim(code)) > 0')
@Index('IDX_products_company_active', ['companyId', 'isActive'])
@Index('UQ_products_company_id', ['companyId', 'id'], { unique: true })
export class Product {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'company_id', type: 'integer' }) companyId: number;
  @ManyToOne(() => Company, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'company_id' })
  company: Company;
  @Column({ type: 'varchar', length: 150 }) name: string;
  @Column({ type: 'varchar', length: 60, nullable: true })
  code: string | null;
  @Column({ name: 'color_code', type: 'varchar', length: 60, nullable: true })
  colorCode: string | null;
  @Column({ name: 'is_active', default: true }) isActive: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
