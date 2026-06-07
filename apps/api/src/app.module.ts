import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { HealthController } from './common/health.controller';
import { DevAuthMiddleware } from './common/dev-auth.middleware';
import { TenantContextMiddleware } from './common/tenant-context.middleware';
import { PermissionsGuard } from './common/permissions.guard';
import { SuperAdminController } from './platform/super-admin.controller';
import { SuperAdminService } from './platform/super-admin.service';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { PatientController } from './patient/patient.controller';
import { PatientService } from './patient/patient.service';
import { EncounterController } from './opd/encounter.controller';
import { EncounterService } from './opd/encounter.service';
import { ConsultationController } from './consultation/consultation.controller';
import { ConsultationService } from './consultation/consultation.service';
import { PrescriptionController } from './prescription/prescription.controller';
import { PrescriptionService } from './prescription/prescription.service';
import { ScheduleController } from './schedule/schedule.controller';
import { ScheduleService } from './schedule/schedule.service';
import { PharmacyController } from './pharmacy/pharmacy.controller';
import { PharmacyService } from './pharmacy/pharmacy.service';
import { BillingModule } from './billing/billing.module';
import { IpdModule } from './ipd/ipd.module';
import { LabModule } from './lab/lab.module';
import { InventoryModule } from './inventory/inventory.module';
import { InsuranceModule } from './insurance/insurance.module';
import { StaffModule } from './staff/staff.module';

@Module({
  imports: [BillingModule, IpdModule, LabModule, InventoryModule, InsuranceModule, StaffModule],
  controllers: [
    HealthController,
    AuthController,
    SuperAdminController,
    PatientController,
    EncounterController,
    ConsultationController,
    PrescriptionController,
    ScheduleController,
    PharmacyController,
  ],
  providers: [
    AuthService,
    SuperAdminService,
    PatientService,
    EncounterService,
    ConsultationService,
    PrescriptionService,
    ScheduleService,
    PharmacyService,
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    const mw = process.env.AUTH_MODE === 'dev' ? DevAuthMiddleware : TenantContextMiddleware;
    consumer.apply(mw).forRoutes('*');
  }
}
