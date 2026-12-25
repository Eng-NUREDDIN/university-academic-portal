import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { WorkgroupsService } from './application/workgroups.service.js';
import { WorkgroupsRepository } from './infrastructure/workgroups.repository.js';
import { WorkgroupsController } from './presentation/workgroups.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [WorkgroupsController],
  providers: [WorkgroupsRepository, WorkgroupsService],
})
export class WorkgroupsModule {}
