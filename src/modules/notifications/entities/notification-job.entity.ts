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
import { User } from '../../users/entities/user.entity';
import { NotificationJobStatus } from '../enums/notification-job-status.enum';
import type { DailyReportResponseDto } from '../../reports/dto/daily-report-response.dto';
@Entity('notification_jobs')
@Index(
  'UQ_notification_daily_recipient',
  ['companyId', 'userId', 'reportDate'],
  { unique: true },
)
@Index('IDX_notification_due', ['status', 'nextAttemptAt', 'id'])
@Index('IDX_notification_lease', ['status', 'leaseUntil'])
@Index('IDX_notification_user_created', ['companyId', 'userId', 'id'])
@Check(
  'CHK_notification_job_status',
  "status IN ('pending','processing','sent','failed','cancelled')",
)
@Check('CHK_notification_attempts', 'attempts >= 0 AND attempts <= 3')
@Check(
  'CHK_notification_lease',
  "(status = 'processing' AND claim_token IS NOT NULL AND lease_until IS NOT NULL) OR (status <> 'processing' AND claim_token IS NULL AND lease_until IS NULL)",
)
export class NotificationJob {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'company_id', type: 'integer' }) companyId: number;
  @Column({ name: 'user_id', type: 'integer' }) userId: number;
  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'company_id', referencedColumnName: 'companyId' },
    { name: 'user_id', referencedColumnName: 'id' },
  ])
  user: User;
  @Column({ name: 'report_date', type: 'date' }) reportDate: string;
  @Column({
    type: 'varchar',
    length: 12,
    default: NotificationJobStatus.PENDING,
  })
  status: NotificationJobStatus;
  @Column({ type: 'integer', default: 0 }) attempts: number;
  @Column({
    name: 'next_attempt_at',
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
  })
  nextAttemptAt: Date;
  @Column({ name: 'claim_token', type: 'uuid', nullable: true, select: false })
  claimToken: string | null;
  @Column({ name: 'lease_until', type: 'timestamptz', nullable: true })
  leaseUntil: Date | null;
  @Column({
    name: 'report_snapshot',
    type: 'jsonb',
    nullable: true,
    select: false,
  })
  reportSnapshot: DailyReportResponseDto | null;
  @Column({
    name: 'last_error_code',
    type: 'varchar',
    length: 40,
    nullable: true,
  })
  lastErrorCode: string | null;
  @Column({ name: 'sent_at', type: 'timestamptz', nullable: true })
  sentAt: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
