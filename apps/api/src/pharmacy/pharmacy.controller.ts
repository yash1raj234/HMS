import { Controller, Get, Post, Param, Req, Query, BadRequestException } from '@nestjs/common';
import { Request } from 'express';
import { PharmacyService } from './pharmacy.service';
import { RequirePermission } from '../common/permissions.guard';

@Controller('pharmacy')
export class PharmacyController {
  constructor(private readonly pharmacyService: PharmacyService) {}

  @Get('prescriptions')
  @RequirePermission('pharmacy.read')
  async listPrescriptions(@Req() req: Request, @Query('status') status?: string) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.pharmacyService.listPrescriptions(req.ctx.db, req.ctx.tenantId, status);
  }

  @Post('prescriptions/:id/dispense')
  @RequirePermission('pharmacy.write')
  async dispenseAndBill(@Req() req: Request, @Param('id') id: string) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.pharmacyService.dispenseAndBill(req.ctx.db, req.ctx.tenantId, req.ctx.userId, id);
  }
}

