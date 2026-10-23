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

@Entity('time_slots')
@Check('CHK_time_slots_name', 'length(btrim(name)) > 0')
@Index('UQ_time_slots_company_name', ['companyId', 'name'], { unique: true })
@Check('CHK_time_slots_different_times', 'start_time <> end_time')
@Index('UQ_time_slots_company_times', ['companyId', 'startTime', 'endTime'], {
  unique: true,
})
@Index('IDX_time_slots_company_active', ['companyId', 'isActive'])
@Index('UQ_time_slots_company_id', ['companyId', 'id'], { unique: true })
export class TimeSlot {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'company_id', type: 'integer' }) companyId: number;
  @ManyToOne(() => Company, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'company_id' })
  company: Company;
  @Column({ type: 'varchar', length: 150 }) name: string;
  @Column({ name: 'start_time', type: 'time', precision: 0 })
  startTime: string;
  @Column({ name: 'end_time', type: 'time', precision: 0 })
  endTime: string;
  @Column({ name: 'is_active', default: true }) isActive: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
