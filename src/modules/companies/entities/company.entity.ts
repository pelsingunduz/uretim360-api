import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ApprovalStatus, SubscriptionPlan } from '../enums/subscription.enum';

@Entity('companies')
@Check(
  'CHK_companies_approval_status',
  `"approval_status" IN ('pending', 'approved', 'rejected')`,
)
@Check(
  'CHK_companies_plan',
  `"plan" IN ('trial', 'monthly', 'yearly', 'unlimited')`,
)
export class Company {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 150 })
  name: string;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  // Kendi kendine kayıt olan şirketler "pending" başlar; sistem yöneticisi onaylar.
  @Index('IDX_companies_approval_status')
  @Column({
    name: 'approval_status',
    type: 'varchar',
    length: 20,
    default: ApprovalStatus.APPROVED,
  })
  approvalStatus: ApprovalStatus;

  @Column({
    type: 'varchar',
    length: 20,
    default: SubscriptionPlan.UNLIMITED,
  })
  plan: SubscriptionPlan;

  // Boşsa süresiz. Geçmişteyse şirket kayıtları görür ama değiştiremez.
  @Column({ name: 'subscription_ends_at', type: 'timestamptz', nullable: true })
  subscriptionEndsAt: Date | null;

  // Kayıt formundaki iletişim telefonu (isteğe bağlı).
  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string | null;

  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
