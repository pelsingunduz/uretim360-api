export type Role = 'systemadmin' | 'companyadmin' | 'employer';
export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  companyId: number | null;
  isActive?: boolean;
}
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';
export type SubscriptionPlan = 'trial' | 'monthly' | 'yearly' | 'unlimited';
export interface Company {
  id: number;
  name: string;
  isActive: boolean;
  approvalStatus: ApprovalStatus;
  plan: SubscriptionPlan;
  // Boşsa süresiz; geçmişteyse şirket salt-okunur.
  subscriptionEndsAt: string | null;
  phone: string | null;
  createdAt: string;
  // Yalnızca sistem yöneticisinin şirket listesinde gelir.
  admins?: { id: number; name: string; email: string; isActive: boolean }[];
}
// Yeni hesap oluşturulunca dönen yanıt; şifre verilmediyse davet durumu da gelir.
export interface CreatedUser extends User {
  invitationSent?: boolean;
}
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}
export type DefinitionKind =
  'production-lines' | 'workers' | 'operations' | 'time-slots' | 'products';
export interface Definition {
  id: number;
  name: string;
  isActive: boolean;
  color?: string;
  category?: string;
  startTime?: string;
  endTime?: string;
  crossesMidnight?: boolean;
  code?: string | null;
  colorCode?: string | null;
  finalOperationId?: number | null;
}
export interface Production {
  id: number;
  productionDate: string;
  productionLineId: number;
  workerId: number;
  operationId: number;
  timeSlotId: number;
  productId: number;
  quantity: number;
  note: string;
  version: number;
  deletedAt: string | null;
  definitionSnapshot: {
    productionLine: Definition;
    worker: Definition;
    operation: Definition;
    timeSlot: Definition;
    product: Definition;
  };
}
export interface Mutation {
  record: Production;
  auditId: number;
  undoUntil: string | null;
  replayed: boolean;
}
export interface Audit {
  id: number;
  recordId: number;
  actorId: number;
  actorName: string | null;
  action: 'create' | 'update' | 'delete' | 'undo';
  reason: string;
  beforeState: Production | null;
  afterState: Production;
  canUndo: boolean;
  undoUntil: string | null;
  createdAt: string;
}
export interface Counts {
  recordCount: number;
  operationQuantity: number;
  finishedQuantity: number;
  unclassifiedRecordCount: number;
  unclassifiedOperationQuantity: number;
  completionCoverage: 'complete' | 'partial';
}
export interface Daily extends Counts {
  date: string;
  productionLineCount: number;
  workerCount: number;
  operationCount: number;
  productCount: number;
}
export interface GroupRow extends Counts {
  id: number;
  name: string;
}
export type GroupBy = 'productionLine' | 'worker' | 'product' | 'operation';
export interface GroupReport {
  items: GroupRow[];
  page: number;
  limit: number;
  hasMore: boolean;
}
export interface Preferences {
  dailyEmailEnabled: boolean;
  dailyEmailTime: string;
  timeZone: string;
}
export interface Job {
  id: number;
  reportDate: string;
  status: 'pending' | 'processing' | 'sent' | 'failed' | 'cancelled';
  attempts: number;
  nextAttemptAt: string;
  lastErrorCode: string | null;
  sentAt: string | null;
  createdAt: string;
}
export type Definitions = Record<DefinitionKind, Definition[]>;
