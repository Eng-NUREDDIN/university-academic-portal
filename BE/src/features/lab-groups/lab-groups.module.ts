import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { LabGroupsService } from './application/lab-groups.service.js';
import { LabGroupsRepository } from './infrastructure/lab-groups.repository.js';
import { LabGroupsController } from './presentation/lab-groups.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [LabGroupsController],
  providers: [LabGroupsRepository, LabGroupsService],
})
export class LabGroupsModule {}
