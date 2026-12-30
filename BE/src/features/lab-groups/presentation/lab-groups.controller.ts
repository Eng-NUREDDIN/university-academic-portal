import { Body, Controller, Get, Headers, HttpCode, Param, Post, Put } from '@nestjs/common';
import { extractBearerToken } from '../../../platform/http/bearer.js';
import { AuthService } from '../../auth/application/auth.service.js';
import { LabGroupsService } from '../application/lab-groups.service.js';

@Controller('lab-groups')
export class LabGroupsController {
  constructor(
    private readonly auth: AuthService,
    private readonly labGroups: LabGroupsService,
  ) {}

  @Get('courses')
  async courses(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.labGroups.listCourses(user);
  }

  @Get('courses/:courseCode')
  async workspace(
    @Headers('authorization') authorization: string | undefined,
    @Param('courseCode') courseCode: string,
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.labGroups.getCourseWorkspace(user, courseCode);
  }

  @Put('courses/:courseCode/config')
  async saveConfig(
    @Headers('authorization') authorization: string | undefined,
    @Param('courseCode') courseCode: string,
    @Body()
    body: {
      courseTitleAr?: unknown;
      minSize?: unknown;
      maxSize?: unknown;
      instructionsAr?: unknown;
      joinDeadline?: unknown;
      published?: unknown;
    },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.labGroups.saveConfig(user, courseCode, body ?? {});
  }

  @Post('courses/:courseCode/groups')
  @HttpCode(201)
  async createGroup(
    @Headers('authorization') authorization: string | undefined,
    @Param('courseCode') courseCode: string,
    @Body()
    body: {
      titleAr?: unknown;
      projectTitleAr?: unknown;
      projectDescriptionAr?: unknown;
      isOverride?: unknown;
      memberUserIds?: unknown;
    },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.labGroups.createGroup(user, courseCode, body ?? {});
  }

  @Post('groups/:groupId/invite')
  @HttpCode(201)
  async invite(
    @Headers('authorization') authorization: string | undefined,
    @Param('groupId') groupId: string,
    @Body() body: { studentUserId?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.labGroups.inviteStudent(user, groupId, body ?? {});
  }

  @Post('groups/:groupId/join-request')
  @HttpCode(201)
  async requestJoin(
    @Headers('authorization') authorization: string | undefined,
    @Param('groupId') groupId: string,
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.labGroups.requestJoin(user, groupId);
  }

  @Post('memberships/:membershipId/respond')
  @HttpCode(200)
  async respond(
    @Headers('authorization') authorization: string | undefined,
    @Param('membershipId') membershipId: string,
    @Body() body: { decision?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.labGroups.respondMembership(user, membershipId, body ?? {});
  }

  @Post('groups/:groupId/leave')
  @HttpCode(200)
  async leave(
    @Headers('authorization') authorization: string | undefined,
    @Param('groupId') groupId: string,
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.labGroups.leaveGroup(user, groupId);
  }

  @Post('groups/:groupId/override-assign')
  @HttpCode(200)
  async overrideAssign(
    @Headers('authorization') authorization: string | undefined,
    @Param('groupId') groupId: string,
    @Body() body: { studentUserId?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.labGroups.instructorAssignStudent(user, groupId, body ?? {});
  }

  @Put('groups/:groupId/project')
  async updateProject(
    @Headers('authorization') authorization: string | undefined,
    @Param('groupId') groupId: string,
    @Body() body: { projectTitleAr?: unknown; projectDescriptionAr?: unknown; submit?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.labGroups.updateProjectProposal(user, groupId, body ?? {});
  }

  @Post('groups/:groupId/project/review')
  @HttpCode(200)
  async reviewProject(
    @Headers('authorization') authorization: string | undefined,
    @Param('groupId') groupId: string,
    @Body() body: { decision?: unknown; feedbackAr?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.labGroups.reviewProjectProposal(user, groupId, body ?? {});
  }

  @Post('courses/:courseCode/transfers')
  @HttpCode(201)
  async createTransfer(
    @Headers('authorization') authorization: string | undefined,
    @Param('courseCode') courseCode: string,
    @Body() body: { toGroupId?: unknown; reasonAr?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.labGroups.createTransferRequest(user, courseCode, body ?? {});
  }

  @Post('transfers/:transferId/decide')
  @HttpCode(200)
  async decideTransfer(
    @Headers('authorization') authorization: string | undefined,
    @Param('transferId') transferId: string,
    @Body() body: { decision?: unknown; decisionNoteAr?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.labGroups.decideTransferRequest(user, transferId, body ?? {});
  }
}
