import { ApiProperty } from '@nestjs/swagger';
import { TenantPlan } from '@ticket-system/shared';

export class PublicUserDto {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  email!: string;
  @ApiProperty()
  firstName!: string;
  @ApiProperty()
  lastName!: string;
}

export class TenantDto {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  name!: string;
  @ApiProperty()
  slug!: string;
  @ApiProperty({ enum: TenantPlan })
  plan!: TenantPlan;
  @ApiProperty()
  isActive!: boolean;
  @ApiProperty()
  createdAt!: string;
  @ApiProperty()
  updatedAt!: string;
}

export class AuthTokensDto {
  @ApiProperty()
  accessToken!: string;
  @ApiProperty()
  refreshToken!: string;
  @ApiProperty({ description: 'Access token TTL in seconds.' })
  expiresIn!: number;
}

export class AuthResponseDto {
  @ApiProperty({ type: PublicUserDto })
  user!: PublicUserDto;
  @ApiProperty({ type: TenantDto })
  tenant!: TenantDto;
  @ApiProperty({ type: AuthTokensDto })
  tokens!: AuthTokensDto;
}
