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

// Entity, veritabanındaki tablonun kod tarafındaki tarifidir; kendisi tabloyu hemen oluşturmaz.
// Her Worker bir işçi satırını temsil eder. Şemayı migration dosyaları kurar.
@Entity('workers')
@Check('CHK_workers_name', 'length(btrim(name)) > 0')
@Index('IDX_workers_company_active', ['companyId', 'isActive'])
@Index('UQ_workers_company_id', ['companyId', 'id'], { unique: true })
export class Worker {
  // id otomatik üretilen kayıt numarası; companyId işçinin hangi şirkete ait olduğunu belirtir.
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'company_id', type: 'integer' }) companyId: number;
  // Bir şirkette çok işçi olabilir. RESTRICT, bağlı işçi varken şirketi fiziksel silmeyi engeller.
  @ManyToOne(() => Company, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'company_id' })
  company: Company;
  @Column({ type: 'varchar', length: 150 }) name: string;
  @Column({ name: 'is_active', default: true }) isActive: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
