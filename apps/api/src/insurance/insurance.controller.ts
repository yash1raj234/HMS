import { Controller, Get, Post, Body, Req, BadRequestException, Param, Patch } from '@nestjs/common';
import { Request } from 'express';
import { InsuranceService } from './insurance.service';
import { RequirePermission } from '../common/permissions.guard';

@Controller('insurance')
export class InsuranceController {
  constructor(private readonly insSvc: InsuranceService) {}

  @Get('providers')
  @RequirePermission('billing.read')
  async getProviders(@Req() req: Request) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.insSvc.getProviders(req.ctx.db);
  }

  @Post('providers')
  @RequirePermission('billing.write')
  async addProvider(@Req() req: Request, @Body() data: { name: string; contact?: string }) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.insSvc.addProvider(req.ctx.db, data);
  }

  @Post('policies')
  @RequirePermission('billing.write')
  async addPatientPolicy(@Req() req: Request, @Body() data: { patientId: string; providerId: string; policyNumber: string; coverageDetails?: string }) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.insSvc.addPatientPolicy(req.ctx.db, data);
  }

  @Get('patients/:id/policies')
  @RequirePermission('billing.read')
  async getPatientPolicies(@Req() req: Request, @Param('id') id: string) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.insSvc.getPatientPolicies(req.ctx.db, id);
  }

  @Get('claims')
  @RequirePermission('billing.read')
  async getClaims(@Req() req: Request) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.insSvc.getClaims(req.ctx.db);
  }

  @Post('claims')
  @RequirePermission('billing.write')
  async createClaim(@Req() req: Request, @Body() data: { billId: string; providerId: string; claimAmount: number; notes?: string }) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.insSvc.createClaim(req.ctx.db, data);
  }

  @Patch('claims/:id/status')
  @RequirePermission('billing.write')
  async updateClaimStatus(@Req() req: Request, @Param('id') id: string, @Body() data: { status: string; approvedAmount?: number }) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.insSvc.updateClaimStatus(req.ctx.db, id, data.status, data.approvedAmount);
  }
}
