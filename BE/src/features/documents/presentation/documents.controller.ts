import { Body, Controller, Get, Headers, HttpCode, Param, Post } from '@nestjs/common';
import { extractBearerToken as extractBearer } from '../../../platform/http/bearer.js';
import { AuthService } from '../../auth/application/auth.service.js';
import { DocumentsService } from '../application/documents.service.js';

@Controller('documents')
export class DocumentsController {
  constructor(
    private readonly auth: AuthService,
    private readonly documents: DocumentsService,
  ) {}

  @Get('my-requests')
  async myDocuments(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.documents.getMyDocuments(user);
  }

  @Post('requests')
  @HttpCode(201)
  async create(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { docTypeCode?: unknown; purposeAr?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.documents.createRequest(user, body ?? {});
  }

  @Get('manage/queue')
  async queue(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.documents.listQueue(user);
  }

  @Post('manage/:docRequestId/process')
  @HttpCode(200)
  async process(
    @Headers('authorization') authorization: string | undefined,
    @Param('docRequestId') docRequestId: string,
    @Body() body: { action?: unknown; reasonAr?: unknown; pickupReceiptNo?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.documents.processRequest(user, docRequestId, body ?? {});
  }
}
