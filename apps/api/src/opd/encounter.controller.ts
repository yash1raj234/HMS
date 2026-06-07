import { Body, Controller, Get, Param, Post, Req, BadRequestException } from '@nestjs/common';
import { Request } from 'express';
import { EncounterService, CreateVisitInput } from './encounter.service';
import { RequirePermission } from '../common/permissions.guard';

@Controller('encounters')
export class EncounterController {
  constructor(private svc: EncounterService) {}

  @Get()
  @RequirePermission('appointment.read')
  today(@Req() req: Request) { return this.svc.today(req.ctx!.db); }

  @Get('queue')
  @RequirePermission('appointment.read')
  queue(@Req() req: Request) { return this.svc.queue(req.ctx!.db); }

  @Post()
  @RequirePermission('appointment.write')
  create(@Req() req: Request, @Body() body: CreateVisitInput) {
    if (!body?.patientId) throw new BadRequestException('patientId is required');
    if (!req.ctx!.tenantId) throw new BadRequestException('No tenant context (select a hospital)');
    return this.svc.create(req.ctx!.db, req.ctx!.tenantId, req.ctx!.userId, body);
  }

  @Post(':id/checkin')
  @RequirePermission('appointment.write')
  checkin(@Req() req: Request, @Param('id') id: string) {
    return this.svc.checkin(req.ctx!.db, req.ctx!.tenantId, req.ctx!.userId, id);
  }

  @Post(':id/cancel')
  @RequirePermission('appointment.write')
  cancel(@Req() req: Request, @Param('id') id: string) {
    return this.svc.cancel(req.ctx!.db, req.ctx!.tenantId, req.ctx!.userId, id);
  }
}
