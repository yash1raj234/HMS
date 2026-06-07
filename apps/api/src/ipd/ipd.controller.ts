import { Controller, Get, Post, Param, Body, Req, BadRequestException } from '@nestjs/common';
import { Request } from 'express';
import { IpdService } from './ipd.service';
import { RequirePermission } from '../common/permissions.guard';

@Controller('ipd')
export class IpdController {
  constructor(private readonly ipdSvc: IpdService) {}

  @Get('wards')
  @RequirePermission('ipd.read')
  async getWards(@Req() req: Request) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.ipdSvc.getWards(req.ctx.db);
  }

  @Post('wards')
  @RequirePermission('ipd.write')
  async addWard(@Req() req: Request, @Body() data: { name: string; type: string; totalBeds: number }) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.ipdSvc.addWard(req.ctx.db, data);
  }

  @Post('admit')
  @RequirePermission('ipd.write')
  async admitPatient(@Req() req: Request, @Body() data: { patientId: string; bedId: string; chiefComplaint?: string }) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.ipdSvc.admitPatient(req.ctx.db, data);
  }

  @Post('admissions/:id/discharge')
  @RequirePermission('ipd.write')
  async dischargePatient(@Req() req: Request, @Param('id') id: string) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.ipdSvc.dischargePatient(req.ctx.db, id);
  }
}
