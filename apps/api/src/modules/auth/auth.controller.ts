import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterTenantDto } from './dto/register-tenant.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { toAuthResponse, toPublicUser, toTenantDto } from './auth.mapper';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { Public } from './decorators/public.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import type { AuthenticatedUser } from './strategies/jwt.strategy';

function extractCtx(req: Request): { ipAddress: string | null; userAgent: string | null } {
  const fwd = req.headers['x-forwarded-for'];
  const ip = Array.isArray(fwd) ? fwd[0] : fwd?.split(',')[0]?.trim() ?? req.ip ?? null;
  const ua = req.headers['user-agent'] ?? null;
  return { ipAddress: ip ?? null, userAgent: ua };
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('register-tenant')
  @ApiOperation({ summary: 'Create a new tenant and its owner user' })
  @ApiResponse({ status: 201, type: AuthResponseDto })
  async registerTenant(
    @Body() dto: RegisterTenantDto,
    @Req() req: Request,
  ): Promise<AuthResponseDto> {
    const result = await this.auth.registerTenant(dto, extractCtx(req));
    return toAuthResponse(result.user, result.tenant, result.tokens);
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  @ApiOperation({ summary: 'Authenticate and receive access + refresh tokens' })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  async login(@Body() dto: LoginDto, @Req() req: Request): Promise<AuthResponseDto> {
    const result = await this.auth.login(dto, extractCtx(req));
    return toAuthResponse(result.user, result.tenant, result.tokens);
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 40 } })
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  @ApiOperation({ summary: 'Rotate refresh token and receive a fresh access token' })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  async refresh(@Body() dto: RefreshTokenDto, @Req() req: Request): Promise<AuthResponseDto> {
    const result = await this.auth.refresh(dto.refreshToken, extractCtx(req));
    return toAuthResponse(result.user, result.tenant, result.tokens);
  }

  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  @ApiOperation({ summary: 'Revoke a refresh token family (idempotent)' })
  @ApiResponse({ status: 204 })
  async logout(@Body() dto: RefreshTokenDto): Promise<void> {
    await this.auth.logout(dto.refreshToken);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @Get('me')
  @ApiOperation({ summary: 'Current authenticated user + tenant' })
  async me(@CurrentUser() user: AuthenticatedUser): Promise<{
    user: ReturnType<typeof toPublicUser>;
    tenant: ReturnType<typeof toTenantDto>;
    roles: string[];
    permissions: string[];
  }> {
    const { user: userRow, tenant } = await this.auth.me(user.userId, user.tenantId);
    return {
      user: toPublicUser(userRow),
      tenant: toTenantDto(tenant),
      roles: user.roles,
      permissions: user.permissions,
    };
  }
}
