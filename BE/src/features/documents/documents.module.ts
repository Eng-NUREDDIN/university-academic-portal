import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { DocumentsService } from './application/documents.service.js';
import { DocumentsRepository } from './infrastructure/documents.repository.js';
import { DocumentsController } from './presentation/documents.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [DocumentsController],
  providers: [DocumentsRepository, DocumentsService],
})
export class DocumentsModule {}
