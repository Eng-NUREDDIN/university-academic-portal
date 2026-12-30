import { Module } from '@nestjs/common';
import { AdminModule } from './features/admin/admin.module.js';
import { AdmissionsModule } from './features/admissions/admissions.module.js';
import { AuthModule } from './features/auth/auth.module.js';
import { ChatModule } from './features/chat/chat.module.js';
import { DocumentsModule } from './features/documents/documents.module.js';
import { GradesModule } from './features/grades/grades.module.js';
import { HealthModule } from './features/health/health.module.js';
import { LabGroupsModule } from './features/lab-groups/lab-groups.module.js';
import { RegistrationModule } from './features/registration/registration.module.js';
import { WorkgroupsModule } from './features/workgroups/workgroups.module.js';
import { DatabaseModule } from './platform/database/database.module.js';

@Module({
  imports: [
    DatabaseModule,
    HealthModule,
    AuthModule,
    AdminModule,
    ChatModule,
    AdmissionsModule,
    RegistrationModule,
    WorkgroupsModule,
    LabGroupsModule,
    GradesModule,
    DocumentsModule,
  ],
})
export class AppModule {}
