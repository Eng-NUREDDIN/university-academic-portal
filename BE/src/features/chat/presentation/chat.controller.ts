import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query, Res } from '@nestjs/common';
import { extractBearerToken } from '../../../platform/http/bearer.js';
import { AuthService } from '../../auth/application/auth.service.js';
import { ChatService } from '../application/chat.service.js';

@Controller('chat')
export class ChatController {
  constructor(
    private readonly auth: AuthService,
    private readonly chat: ChatService,
  ) {}

  @Get('directory')
  async directory(
    @Headers('authorization') authorization: string | undefined,
    @Query('q') query?: string,
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.chat.getDirectory(user, query);
  }

  @Get('conversations')
  async conversations(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.chat.listConversations(user);
  }

  @Post('conversations')
  @HttpCode(200)
  async openConversation(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { peerUserId?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.chat.openOrCreateConversation(user, body ?? {});
  }

  @Get('conversations/:conversationId/messages')
  async messages(
    @Headers('authorization') authorization: string | undefined,
    @Param('conversationId') conversationId: string,
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.chat.getMessages(user, conversationId);
  }

  @Post('conversations/:conversationId/messages')
  @HttpCode(201)
  async send(
    @Headers('authorization') authorization: string | undefined,
    @Param('conversationId') conversationId: string,
    @Body()
    body: {
      body?: unknown;
      attachment?: { fileName?: unknown; mimeType?: unknown; dataBase64?: unknown };
    },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    return this.chat.sendMessage(user, conversationId, body ?? {});
  }

  @Get('attachments/:attachmentId')
  async download(
    @Headers('authorization') authorization: string | undefined,
    @Param('attachmentId') attachmentId: string,
    @Res() res: {
      setHeader(name: string, value: string): void;
      status(code: number): { send(data: Buffer): void };
    },
  ) {
    const user = await this.auth.getCurrentUser(extractBearerToken(authorization));
    const file = await this.chat.downloadAttachment(user, attachmentId);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(file.fileName)}`);
    res.status(200).send(file.buffer);
  }
}
