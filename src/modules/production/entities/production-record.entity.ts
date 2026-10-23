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
import { User } from '../../users/entities/user.entity';
import type { ProductionDefinitionSnapshot } from '../types/production-state';
import { ProductionLine } from '../../production-lines/entities/production-line.entity';
import { Worker } from '../../workers/entities/worker.entity';
import { Operation } from '../../operations/entities/operation.entity';
import { TimeSlot } from '../../time-slots/entities/time-slot.entity';
import { Product } from '../../products/entities/product.entity';

@Entity('production_records')
@Check('CHK_production_quantity', 'quantity >= 0')
@Check('CHK_production_version', 'version > 0')
@Check(
  'CHK_production_deletion',
  '(deleted_at IS NULL AND deleted_by_id IS NULL) OR (deleted_at IS NOT NULL AND deleted_by_id IS NOT NULL)',
)
@Index('UQ_production_company_id', ['companyId', 'id'], { unique: true })
@Index('UQ_production_request', ['companyId', 'createRequestId'], {
  unique: true,
})
@Index('IDX_production_company_date', ['companyId', 'productionDate', 'id'])
@Index(
  'UQ_production_active_combination',
  [
    'companyId',
    'productionDate',
    'productionLineId',
    'workerId',
    'operationId',
    'timeSlotId',
    'productId',
  ],
  { unique: true, where: '"deleted_at" IS NULL' },
)
export class ProductionRecord {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'company_id', type: 'integer' }) companyId: number;
  @ManyToOne(() => Company, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'company_id' })
  company: Company;
  @Column({ name: 'production_date', type: 'date' }) productionDate: string;
  @Column({ name: 'production_line_id', type: 'integer' })
  productionLineId: number;
  @ManyToOne(() => ProductionLine, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'company_id', referencedColumnName: 'companyId' },
    { name: 'production_line_id', referencedColumnName: 'id' },
  ])
  productionLine: ProductionLine;
  @Column({ name: 'worker_id', type: 'integer' }) workerId: number;
  @ManyToOne(() => Worker, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'company_id', referencedColumnName: 'companyId' },
    { name: 'worker_id', referencedColumnName: 'id' },
  ])
  worker: Worker;
  @Column({ name: 'operation_id', type: 'integer' }) operationId: number;
  @ManyToOne(() => Operation, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'company_id', referencedColumnName: 'companyId' },
    { name: 'operation_id', referencedColumnName: 'id' },
  ])
  operation: Operation;
  @Column({ name: 'time_slot_id', type: 'integer' }) timeSlotId: number;
  @ManyToOne(() => TimeSlot, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'company_id', referencedColumnName: 'companyId' },
    { name: 'time_slot_id', referencedColumnName: 'id' },
  ])
  timeSlot: TimeSlot;
  @Column({ name: 'product_id', type: 'integer' }) productId: number;
  @ManyToOne(() => Product, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'company_id', referencedColumnName: 'companyId' },
    { name: 'product_id', referencedColumnName: 'id' },
  ])
  product: Product;
  @Column({ type: 'integer' }) quantity: number;
  @Column({ type: 'varchar', length: 500, default: '' }) note: string;
  @Column({ name: 'definition_snapshot', type: 'jsonb' })
  definitionSnapshot: ProductionDefinitionSnapshot;
  @Column({ type: 'integer', default: 1 }) version: number;
  @Column({ name: 'create_request_id', type: 'uuid', select: false })
  createRequestId: string;
  @Column({
    name: 'create_request_hash',
    type: 'varchar',
    length: 64,
    select: false,
  })
  createRequestHash: string;
  @Column({ name: 'created_by_id', type: 'integer', nullable: false })
  createdById: number;
  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'company_id', referencedColumnName: 'companyId' },
    { name: 'created_by_id', referencedColumnName: 'id' },
  ])
  createdBy: User;
  @Column({ name: 'updated_by_id', type: 'integer', nullable: false })
  updatedById: number;
  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'company_id', referencedColumnName: 'companyId' },
    { name: 'updated_by_id', referencedColumnName: 'id' },
  ])
  updatedBy: User;
  @Column({ name: 'deleted_by_id', type: 'integer', nullable: true })
  deletedById: number | null;
  @ManyToOne(() => User, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'company_id', referencedColumnName: 'companyId' },
    { name: 'deleted_by_id', referencedColumnName: 'id' },
  ])
  deletedBy: User | null;
  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
