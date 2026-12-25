import { Module } from '@nestjs/common';
import { AuthService } from './application/auth.service.js';
import { AuthRepository } from './infrastructure/auth.repository.js';
import { AuthController } from './presentation/auth.controller.js';

@Module({
  controllers: [AuthController],
  providers: [AuthRepository, AuthService],
  exports: [AuthService],
})
export class AuthModule {}
