import { PartialType, PickType } from '@nestjs/swagger';
import { CreateUserDto } from './create-user.dto';
export class UpdateUserDto extends PartialType(
  PickType(CreateUserDto, ['name', 'email'] as const),
  { skipNullProperties: false },
) {}
export class UpdateProfileDto extends PickType(CreateUserDto, [
  'name',
] as const) {}
