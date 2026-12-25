import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AdmissionsService } from './application/admissions.service.js';
import { AdmissionsRepository } from './infrastructure/admissions.repository.js';
import { AdmissionsController } from './presentation/admissions.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [AdmissionsController],
  providers: [AdmissionsRepository, AdmissionsService],
})
export class AdmissionsModule {}
