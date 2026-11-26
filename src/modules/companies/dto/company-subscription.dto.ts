import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { ListQueryDto } from '../../../common/dto/list-query.dto';
import { IsDateOnly } from '../../../common/validation/date-only.validator';
import { ApprovalStatus, SubscriptionPlan } from '../enums/subscription.enum';

export class CompaniesListQueryDto extends ListQueryDto {
  @ApiPropertyOptional({ enum: ApprovalStatus })
  @IsOptional()
  @IsEnum(ApprovalStatus)
  approvalStatus?: ApprovalStatus;
}

export class ApproveCompanyDto {
  @ApiPropertyOptional({
    default: 14,
    minimum: 1,
    maximum: 90,
    description: 'Ücretsiz deneme süresi (gün)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(90)
  trialDays?: number;
}

export class RejectCompanyDto {
  @ApiPropertyOptional({
    maxLength: 500,
    description: 'Başvurana e-postayla iletilecek kısa açıklama',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class CompanySubscriptionDto {
  @ApiProperty({ enum: SubscriptionPlan })
  @IsEnum(SubscriptionPlan)
  plan: SubscriptionPlan;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '2027-01-31',
    description:
      'Aboneliğin son günü (dahil, İstanbul saati). Süresiz plan için null.',
  })
  @ValidateIf(
    (dto: CompanySubscriptionDto) => dto.plan !== SubscriptionPlan.UNLIMITED,
  )
  @IsDateOnly()
  endsOn: string | null;
}
