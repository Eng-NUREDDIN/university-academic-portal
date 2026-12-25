import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { RegistrationService } from './application/registration.service.js';
import { RegistrationRepository } from './infrastructure/registration.repository.js';
import { RegistrationController } from './presentation/registration.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [RegistrationController],
  providers: [RegistrationRepository, RegistrationService],
})
export class RegistrationModule {}
