import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { ProductionRecord } from './production-record.entity';
import { ProductionAuditAction } from '../enums/production-audit-action.enum';
import type { ProductionState } from '../types/production-state';

@Entity('production_audit')
@Check(
  'CHK_production_audit_action',
  "action IN ('create','update','delete','undo')",
)
@Check(
  'CHK_production_audit_undo',
  "(action = 'undo' AND undo_of_id IS NOT NULL) OR (action <> 'undo' AND undo_of_id IS NULL)",
)
@Index('UQ_production_audit_company_id', ['companyId', 'id'], { unique: true })
@Index('UQ_production_audit_undo', ['companyId', 'undoOfId'], { unique: true })
@Index('IDX_production_audit_company_created', ['companyId', 'createdAt', 'id'])
@Index('IDX_production_audit_company_record', ['companyId', 'recordId', 'id'])
export class ProductionAudit {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'company_id', type: 'integer' }) companyId: number;
  @Column({ name: 'record_id', type: 'integer' }) recordId: number;
  @ManyToOne(() => ProductionRecord, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'company_id', referencedColumnName: 'companyId' },
    { name: 'record_id', referencedColumnName: 'id' },
  ])
  record: ProductionRecord;
  @Column({ name: 'actor_id', type: 'integer' }) actorId: number;
  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'company_id', referencedColumnName: 'companyId' },
    { name: 'actor_id', referencedColumnName: 'id' },
  ])
  actor: User;
  @Column({ type: 'varchar', length: 20 }) action: ProductionAuditAction;
  @Column({ type: 'varchar', length: 500 }) reason: string;
  @Column({ name: 'before_state', type: 'jsonb', nullable: true })
  beforeState: ProductionState | null;
  @Column({ name: 'after_state', type: 'jsonb' }) afterState: ProductionState;
  @Column({ name: 'undo_of_id', type: 'integer', nullable: true }) undoOfId:
    number | null;
  @ManyToOne(() => ProductionAudit, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'company_id', referencedColumnName: 'companyId' },
    { name: 'undo_of_id', referencedColumnName: 'id' },
  ])
  undoOf: ProductionAudit | null;
  @Column({ name: 'undo_until', type: 'timestamptz', nullable: true })
  undoUntil: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
