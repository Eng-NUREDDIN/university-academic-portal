import { Body, Controller, Get, Headers, HttpCode, Param, Post } from '@nestjs/common';
import { extractBearerToken as extractBearer } from '../../../platform/http/bearer.js';
import { AuthService } from '../../auth/application/auth.service.js';
import { GradesService } from '../application/grades.service.js';

@Controller('grades')
export class GradesController {
  constructor(
    private readonly auth: AuthService,
    private readonly grades: GradesService,
  ) {}

  @Get('my-grades')
  async myGrades(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.grades.getMyPublishedGrades(user);
  }

  @Post('objections')
  @HttpCode(201)
  async submitObjection(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { gradeId?: unknown; reasonAr?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.grades.submitObjection(user, body ?? {});
  }

  @Get('manage')
  async manageOverview(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.grades.getStaffOverview(user);
  }

  @Post('manage/draft')
  @HttpCode(201)
  async createDraft(
    @Headers('authorization') authorization: string | undefined,
    @Body()
    body: {
      studentUserId?: unknown;
      courseCode?: unknown;
      courseTitleAr?: unknown;
      score?: unknown;
      termId?: unknown;
    },
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.grades.createDraftGrade(user, body ?? {});
  }

  @Post('manage/:gradeId/review')
  @HttpCode(200)
  async review(
    @Headers('authorization') authorization: string | undefined,
    @Param('gradeId') gradeId: string,
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.grades.reviewGrade(user, gradeId);
  }

  @Post('manage/:gradeId/publish')
  @HttpCode(200)
  async publish(
    @Headers('authorization') authorization: string | undefined,
    @Param('gradeId') gradeId: string,
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.grades.publishGrade(user, gradeId);
  }

  @Post('manage/objections/:objectionId/decide')
  @HttpCode(200)
  async decideObjection(
    @Headers('authorization') authorization: string | undefined,
    @Param('objectionId') objectionId: string,
    @Body() body: { decision?: unknown; adjustedScore?: unknown; decisionReasonAr?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.grades.decideObjection(user, objectionId, body ?? {});
  }
}
