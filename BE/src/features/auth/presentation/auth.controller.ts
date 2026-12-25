import { Body, Controller, Get, Headers, HttpCode, Post } from '@nestjs/common';
import { AuthService, type LoginInput } from '../application/auth.service.js';

function extractBearerToken(authorization?: string): string | null {
  if (!authorization) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authorization.trim());
  return match ? match[1].trim() : null;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(200)
  login(@Body() body: LoginInput) {
    return this.auth.login(body ?? {});
  }

  @Get('me')
  me(@Headers('authorization') authorization?: string) {
    return this.auth.getCurrentUser(extractBearerToken(authorization));
  }

  @Post('logout')
  @HttpCode(200)
  logout(@Headers('authorization') authorization?: string) {
    return this.auth.logout(extractBearerToken(authorization));
  }
}
