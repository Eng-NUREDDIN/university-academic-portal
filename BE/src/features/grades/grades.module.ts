import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { GradesService } from './application/grades.service.js';
import { GradesRepository } from './infrastructure/grades.repository.js';
import { GradesController } from './presentation/grades.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [GradesController],
  providers: [GradesRepository, GradesService],
})
export class GradesModule {}
