import { Body, Controller, Get, Headers, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { extractBearerToken } from '../../../platform/http/bearer.js';
import { AuthService } from '../../auth/application/auth.service.js';
import { AdminService } from '../application/admin.service.js';

@Controller('admin/staff')
export class AdminController {
  constructor(
    private readonly auth: AuthService,
    private readonly admin: AdminService,
  ) {}

  @Get()
  async matrix(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.admin.getStaffMatrix(user);
  }

  @Post()
  @HttpCode(201)
  async create(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: {
      username?: unknown;
      email?: unknown;
      displayNameAr?: unknown;
      departmentAr?: unknown;
      password?: unknown;
      role?: unknown;
      permissions?: unknown;
    },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.admin.createStaffAccount(user, body ?? {});
  }

  @Patch(':userId/permissions')
  async updatePermissions(
    @Headers('authorization') authorization: string | undefined,
    @Param('userId') userId: string,
    @Body() body: { permissions?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.admin.updatePermissions(user, userId, body ?? {});
  }

  @Patch(':userId/status')
  async updateStatus(
    @Headers('authorization') authorization: string | undefined,
    @Param('userId') userId: string,
    @Body() body: { status?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.admin.updateAccountStatus(user, userId, body ?? {});
  }
}
