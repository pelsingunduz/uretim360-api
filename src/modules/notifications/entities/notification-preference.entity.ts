import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
@Entity('notification_preferences')
@Check(
  'CHK_notification_time',
  "daily_email_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'",
)
export class NotificationPreference {
  @PrimaryColumn({ name: 'user_id', type: 'integer' }) userId: number;
  @Column({ name: 'company_id', type: 'integer' }) companyId: number;
  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'company_id', referencedColumnName: 'companyId' },
    { name: 'user_id', referencedColumnName: 'id' },
  ])
  user: User;
  @Column({ name: 'daily_email_enabled', default: false })
  dailyEmailEnabled: boolean;
  @Column({
    name: 'daily_email_time',
    type: 'varchar',
    length: 5,
    default: '18:00',
  })
  dailyEmailTime: string;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
