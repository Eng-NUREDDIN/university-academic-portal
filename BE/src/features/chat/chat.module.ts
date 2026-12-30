import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ChatService } from './application/chat.service.js';
import { ChatRepository } from './infrastructure/chat.repository.js';
import { ChatController } from './presentation/chat.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [ChatController],
  providers: [ChatRepository, ChatService],
})
export class ChatModule {}
