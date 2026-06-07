import { Body, Controller, Get, Post, Req, BadRequestException } from '@nestjs/common';
import { Request } from 'express';
import { PatientService, RegisterPatientInput } from './patient.service';
import { RequirePermission } from '../common/permissions.guard';

@Controller('patients')
export class PatientController {
  constructor(private svc: PatientService) {}

  @Get()
  @RequirePermission('patient.read')
  list(@Req() req: Request) {
    return this.svc.list(req.ctx!.db);
  }

  @Post()
  @RequirePermission('patient.write')
  register(@Req() req: Request, @Body() body: RegisterPatientInput) {
    if (!body?.fullName?.trim()) throw new BadRequestException('fullName is required');
    if (!req.ctx!.tenantId) throw new BadRequestException('No tenant context (select a hospital)');
    return this.svc.register(req.ctx!.db, req.ctx!.tenantId, req.ctx!.userId, body);
  }
}
