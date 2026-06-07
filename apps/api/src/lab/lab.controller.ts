import { Controller, Get, Post, Param, Body, Req, BadRequestException, Patch, Query } from '@nestjs/common';
import { Request } from 'express';
import { LabService } from './lab.service';
import { RequirePermission } from '../common/permissions.guard';

@Controller('lab')
export class LabController {
  constructor(private readonly labSvc: LabService) {}

  @Get('catalog')
  @RequirePermission('lab.read')
  async getCatalog(@Req() req: Request) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.labSvc.getCatalog(req.ctx.db);
  }

  @Post('catalog')
  @RequirePermission('lab.write')
  async addTestToCatalog(@Req() req: Request, @Body() data: { code: string; name: string; price: number }) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.labSvc.addTestToCatalog(req.ctx.db, data);
  }

  @Get('orders')
  @RequirePermission('lab.read')
  async getOrders(@Req() req: Request, @Query('status') status?: string) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.labSvc.getOrders(req.ctx.db, status);
  }

  @Post('orders')
  @RequirePermission('lab.write')
  async createOrder(@Req() req: Request, @Body() data: { patientId: string; testId: string; encounterId?: string; providerId?: string; notes?: string }) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.labSvc.createOrder(req.ctx.db, data);
  }

  @Patch('orders/:id/status')
  @RequirePermission('lab.write')
  async updateOrderStatus(@Req() req: Request, @Param('id') id: string, @Body('status') status: string) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.labSvc.updateOrderStatus(req.ctx.db, id, status);
  }

  @Post('orders/:id/results')
  @RequirePermission('lab.write')
  async addResult(@Req() req: Request, @Param('id') id: string, @Body() data: { testName: string; value: string; unit?: string; refRange?: string; notes?: string }) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.labSvc.addResult(req.ctx.db, id, data);
  }
}
