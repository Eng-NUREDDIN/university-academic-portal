import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query } from '@nestjs/common';
import { extractBearerToken as extractBearer } from '../../../platform/http/bearer.js';
import { AuthService } from '../../auth/application/auth.service.js';
import { WorkgroupsService } from '../application/workgroups.service.js';

@Controller('workgroups')
export class WorkgroupsController {
  constructor(
    private readonly auth: AuthService,
    private readonly workgroups: WorkgroupsService,
  ) {}

  @Get()
  async list(
    @Headers('authorization') authorization: string | undefined,
    @Query('sectionId') sectionId?: string,
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.workgroups.list(user, sectionId?.trim() || undefined);
  }

  @Post()
  @HttpCode(201)
  async create(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: {
      sectionId?: unknown;
      courseCode?: unknown;
      titleAr?: unknown;
      maxMembers?: unknown;
      coordinatorUserId?: unknown;
    },
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.workgroups.createGroup(user, body ?? {});
  }

  @Post(':workgroupId/assign')
  @HttpCode(200)
  async assign(
    @Headers('authorization') authorization: string | undefined,
    @Param('workgroupId') workgroupId: string,
    @Body() body: { userId?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.workgroups.assignMember(user, workgroupId, body ?? {});
  }

  @Post(':workgroupId/join-requests')
  @HttpCode(201)
  async requestJoin(
    @Headers('authorization') authorization: string | undefined,
    @Param('workgroupId') workgroupId: string,
    @Body() body: { noteAr?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.workgroups.requestJoin(user, workgroupId, body ?? {});
  }

  @Post('join-requests/:joinRequestId/decide')
  @HttpCode(200)
  async decide(
    @Headers('authorization') authorization: string | undefined,
    @Param('joinRequestId') joinRequestId: string,
    @Body() body: { decision?: unknown; noteAr?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.workgroups.decideJoinRequest(user, joinRequestId, body ?? {});
  }
}
