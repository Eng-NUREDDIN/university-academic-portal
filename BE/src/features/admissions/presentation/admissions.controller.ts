import { Body, Controller, Get, Headers, HttpCode, Param, Post } from '@nestjs/common';
import { extractBearerToken as extractBearer } from '../../../platform/http/bearer.js';
import { AuthService } from '../../auth/application/auth.service.js';
import { AdmissionsService } from '../application/admissions.service.js';

@Controller('admissions')
export class AdmissionsController {
  constructor(
    private readonly auth: AuthService,
    private readonly admissions: AdmissionsService,
  ) {}

  @Get('my-application')
  async myApplication(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.admissions.getMyApplication(user);
  }

  @Post('my-application/items/:itemId/upload')
  @HttpCode(200)
  async uploadItem(
    @Headers('authorization') authorization: string | undefined,
    @Param('itemId') itemId: string,
    @Body() body: { fileName?: unknown; fileSizeKb?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.admissions.uploadMyItem(user, itemId, body ?? {});
  }

  @Post('my-application/submit')
  @HttpCode(200)
  async submitMyApplication(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.admissions.submitMyApplication(user);
  }

  @Post('my-application/replies')
  @HttpCode(200)
  async addMyReply(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { body?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.admissions.addMyVisibleReply(user, body ?? {});
  }

  @Get('queue')
  async queue(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.admissions.listQueue(user);
  }

  @Get('queue/:applicationId')
  async dossier(
    @Headers('authorization') authorization: string | undefined,
    @Param('applicationId') applicationId: string,
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.admissions.getQueueDossier(user, applicationId);
  }

  @Post('queue/:applicationId/digital-review')
  @HttpCode(200)
  async digitalReview(
    @Headers('authorization') authorization: string | undefined,
    @Param('applicationId') applicationId: string,
    @Body() body: { itemId?: unknown; decision?: unknown; reason?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.admissions.reviewDigitalItem(user, applicationId, body ?? {});
  }

  @Post('queue/:applicationId/verify-original')
  @HttpCode(200)
  async verifyOriginal(
    @Headers('authorization') authorization: string | undefined,
    @Param('applicationId') applicationId: string,
    @Body() body: { itemId?: unknown; status?: unknown; receiptNo?: unknown; notes?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.admissions.verifyOriginalItem(user, applicationId, body ?? {});
  }

  @Post('queue/:applicationId/approve')
  @HttpCode(200)
  async approve(
    @Headers('authorization') authorization: string | undefined,
    @Param('applicationId') applicationId: string,
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.admissions.approveApplication(user, applicationId);
  }

  @Post('queue/:applicationId/replies')
  @HttpCode(200)
  async staffReply(
    @Headers('authorization') authorization: string | undefined,
    @Param('applicationId') applicationId: string,
    @Body() body: { body?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.admissions.addStaffVisibleReply(user, applicationId, body ?? {});
  }

  @Post('queue/:applicationId/internal-notes')
  @HttpCode(200)
  async internalNote(
    @Headers('authorization') authorization: string | undefined,
    @Param('applicationId') applicationId: string,
    @Body() body: { body?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.admissions.addInternalNote(user, applicationId, body ?? {});
  }
}
