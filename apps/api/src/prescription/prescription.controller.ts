// HMS SaaS — Prescription controller.
import { Body, Controller, Get, Param, Post, Req, BadRequestException } from '@nestjs/common';
import { Request } from 'express';
import { PrescriptionService, CreatePrescriptionInput } from './prescription.service';
import { RequirePermission } from '../common/permissions.guard';

@Controller()
export class PrescriptionController {
  constructor(private svc: PrescriptionService) {}

  /** Create a prescription for an encounter. */
  @Post('encounters/:encounterId/prescriptions')
  @RequirePermission('prescription.write')
  create(
    @Req() req: Request,
    @Param('encounterId') encounterId: string,
    @Body() body: CreatePrescriptionInput,
  ) {
    if (!body?.items?.length) throw new BadRequestException('items array is required');
    return this.svc.create(req.ctx!.db, req.ctx!.tenantId, req.ctx!.userId, encounterId, body);
  }

  /** List prescriptions for an encounter. */
  @Get('encounters/:encounterId/prescriptions')
  @RequirePermission('prescription.read')
  listForEncounter(@Req() req: Request, @Param('encounterId') encounterId: string) {
    return this.svc.listForEncounter(req.ctx!.db, encounterId);
  }

  /** Get a single prescription. */
  @Get('prescriptions/:id')
  @RequirePermission('prescription.read')
  getById(@Req() req: Request, @Param('id') id: string) {
    return this.svc.getById(req.ctx!.db, id);
  }

  /** Finalize a draft prescription. */
  @Post('prescriptions/:id/finalize')
  @RequirePermission('prescription.write')
  finalize(@Req() req: Request, @Param('id') id: string) {
    return this.svc.finalize(req.ctx!.db, req.ctx!.tenantId, req.ctx!.userId, id);
  }
}
