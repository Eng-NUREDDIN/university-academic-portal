import { Body, Controller, Get, Headers, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { extractBearerToken as extractBearer } from '../../../platform/http/bearer.js';
import { AuthService } from '../../auth/application/auth.service.js';
import { RegistrationService } from '../application/registration.service.js';

@Controller('registration')
export class RegistrationController {
  constructor(
    private readonly auth: AuthService,
    private readonly registration: RegistrationService,
  ) {}

  @Get('catalog')
  async catalog(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.registration.getStudentCatalog(user);
  }

  @Post('enroll')
  @HttpCode(200)
  async enroll(
    @Headers('authorization') authorization: string | undefined,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() body: { sectionId?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.registration.enroll(user, body ?? {}, idempotencyKey);
  }

  @Post('swap')
  @HttpCode(200)
  async swap(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { enrollmentId?: unknown; targetSectionId?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.registration.swapSection(user, body ?? {});
  }

  @Post('enrollments/:enrollmentId/drop')
  @HttpCode(200)
  async drop(
    @Headers('authorization') authorization: string | undefined,
    @Param('enrollmentId') enrollmentId: string,
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.registration.dropEnrollment(user, enrollmentId);
  }

  @Get('manage/offerings')
  async manageOfferings(@Headers('authorization') authorization?: string) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.registration.getManagementOfferings(user);
  }

  @Patch('manage/sections/:sectionId')
  async updateSection(
    @Headers('authorization') authorization: string | undefined,
    @Param('sectionId') sectionId: string,
    @Body() body: { capacity?: unknown; status?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.registration.updateSectionCapacity(user, sectionId, body ?? {});
  }

  @Patch('manage/windows')
  async updateWindows(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { registrationWindowOpen?: unknown; addDropWindowOpen?: unknown },
  ) {
    const user = await this.auth.getCurrentUser(extractBearer(authorization));
    return this.registration.updateWindows(user, body ?? {});
  }
}
