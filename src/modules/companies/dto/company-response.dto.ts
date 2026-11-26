import { ApiProperty } from '@nestjs/swagger';
import { ApprovalStatus, SubscriptionPlan } from '../enums/subscription.enum';

export class CompanyAdminSummaryDto {
  @ApiProperty() id: number;
  @ApiProperty() name: string;
  @ApiProperty() email: string;
  @ApiProperty() isActive: boolean;
}
export class CompanyResponseDto {
  @ApiProperty() id: number;
  @ApiProperty() name: string;
  @ApiProperty() isActive: boolean;
  @ApiProperty({ enum: ApprovalStatus }) approvalStatus: ApprovalStatus;
  @ApiProperty({ enum: SubscriptionPlan }) plan: SubscriptionPlan;
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Boşsa süresiz; geçmişteyse şirket salt-okunurdur',
  })
  subscriptionEndsAt: string | null;
  @ApiProperty({ type: String, nullable: true }) phone: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: string;
  @ApiProperty({
    type: [CompanyAdminSummaryDto],
    required: false,
    description: 'Yalnızca sistem yöneticisi şirket listesinde döner',
  })
  admins?: CompanyAdminSummaryDto[];
}
