import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity('login_limits')
export class LoginLimit {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  key: string;

  @Column({ type: 'integer' })
  attempts: number;

  @Index('IDX_login_limits_resets_at')
  @Column({ name: 'resets_at', type: 'timestamptz' })
  resetsAt: Date;
}
