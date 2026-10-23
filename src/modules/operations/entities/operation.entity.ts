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

@Entity('operations')
@Check('CHK_operations_name', 'length(btrim(name)) > 0')
@Index('UQ_operations_company_name', ['companyId', 'name'], { unique: true })
@Index('IDX_operations_company_active', ['companyId', 'isActive'])
@Index('UQ_operations_company_id', ['companyId', 'id'], { unique: true })
export class Operation {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'company_id', type: 'integer' }) companyId: number;
  @ManyToOne(() => Company, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'company_id' })
  company: Company;
  @Column({ type: 'varchar', length: 150 }) name: string;
  @Column({ type: 'varchar', length: 100, default: '' })
  category: string;
  @Column({ name: 'is_active', default: true }) isActive: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
