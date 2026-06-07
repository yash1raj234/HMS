// HMS SaaS — Consultation controller. Routes for the doctor's clinical flow.
import { Body, Controller, Get, Param, Post, Req, BadRequestException } from '@nestjs/common';
import { Request } from 'express';
import { ConsultationService, RecordVitalsInput, AddDiagnosisInput } from './consultation.service';
import { RequirePermission } from '../common/permissions.guard';

@Controller('encounters')
export class ConsultationController {
  constructor(private svc: ConsultationService) {}

  /** Full encounter detail with vitals, diagnoses, prescriptions. */
  @Get(':id/detail')
  @RequirePermission('encounter.read')
  detail(@Req() req: Request, @Param('id') id: string) {
    return this.svc.getEncounterDetail(req.ctx!.db, id);
  }

  /** Doctor's queue for today (assigned + unassigned encounters). */
  @Get('doctor-queue')
  @RequirePermission('consultation.read')
  doctorQueue(@Req() req: Request) {
    const providerId = req.query.providerId as string | undefined;
    return this.svc.doctorQueue(req.ctx!.db, providerId);
  }

  /** Doctor's completed consultations for today. */
  @Get('doctor-completed')
  @RequirePermission('consultation.read')
  doctorCompleted(@Req() req: Request) {
    const providerId = req.query.providerId as string | undefined;
    return this.svc.doctorCompleted(req.ctx!.db, providerId);
  }

  /** Start consultation — WAITING/SCHEDULED → IN_PROGRESS. */
  @Post(':id/start')
  @RequirePermission('consultation.write')
  start(@Req() req: Request, @Param('id') id: string) {
    return this.svc.startConsultation(req.ctx!.db, req.ctx!.tenantId, req.ctx!.userId, id);
  }

  /** Record vitals for an encounter. */
  @Post(':id/vitals')
  @RequirePermission('vitals.write')
  recordVitals(@Req() req: Request, @Param('id') id: string, @Body() body: RecordVitalsInput) {
    return this.svc.recordVitals(req.ctx!.db, req.ctx!.tenantId, req.ctx!.userId, id, body);
  }

  /** Add a diagnosis to an encounter. */
  @Post(':id/diagnosis')
  @RequirePermission('diagnosis.write')
  addDiagnosis(@Req() req: Request, @Param('id') id: string, @Body() body: AddDiagnosisInput) {
    if (!body?.description?.trim()) throw new BadRequestException('description is required');
    return this.svc.addDiagnosis(req.ctx!.db, req.ctx!.tenantId, req.ctx!.userId, id, body);
  }

  /** Complete consultation — IN_PROGRESS → COMPLETED. */
  @Post(':id/complete')
  @RequirePermission('consultation.write')
  complete(@Req() req: Request, @Param('id') id: string) {
    return this.svc.completeConsultation(req.ctx!.db, req.ctx!.tenantId, req.ctx!.userId, id);
  }
}
